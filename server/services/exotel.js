import { config, exotelConfigured, isProduction, requireValue } from '../config/index.js';
import { httpError } from '../utils/httpError.js';
import { toExotelMobile } from '../utils/phone.js';
import { parseXmlValue } from '../utils/xml.js';

function authorization() {
  const key = requireValue(config.exotel.apiKey, 'EXOTEL_API_KEY is not configured.');
  const token = requireValue(config.exotel.apiToken, 'EXOTEL_API_TOKEN is not configured.');
  return `Basic ${Buffer.from(`${key}:${token}`).toString('base64')}`;
}

function webhookUrl(path) {
  const base = requireValue(config.publicBaseUrl, 'PUBLIC_BASE_URL is required for Exotel voice webhooks.');
  const secret = requireValue(config.exotel.webhookSecret, 'EXOTEL_WEBHOOK_SECRET is required for signed voice webhooks.');
  const url = new URL(path, base);
  if (isProduction && url.protocol !== 'https:') throw httpError(503, 'PUBLIC_BASE_URL must use HTTPS in production.');
  url.searchParams.set('token', secret);
  return url.toString();
}

function parseCallXml(xml) {
  return {
    callSid: parseXmlValue(xml, 'Sid'),
    status: parseXmlValue(xml, 'Status'),
    duration: Number(parseXmlValue(xml, 'Duration') || 0),
    recordingUrl: parseXmlValue(xml, 'RecordingUrl'),
    rawStatus: parseXmlValue(xml, 'Status')
  };
}

function providerMessage(text) {
  try {
    const payload = JSON.parse(text);
    return payload?.message || payload?.error?.message || payload?.description || text.slice(0, 500);
  } catch {
    return parseXmlValue(text, 'Message') || text.slice(0, 500);
  }
}

async function providerRequest(url, options, failureMessage) {
  let response;
  try {
    response = await fetch(url, options);
  } catch {
    throw httpError(502, failureMessage);
  }
  const text = await response.text();
  if (!response.ok) {
    throw httpError(502, failureMessage, {
      providerStatus: response.status,
      providerMessage: providerMessage(text)
    });
  }
  return { response, text };
}

export function normalizeCallStatus(status) {
  const value = String(status || '').toLowerCase();
  if (['completed', 'failed', 'busy', 'no-answer'].includes(value)) return value;
  if (value === 'terminated') return 'completed';
  if (value === 'ringing') return 'ringing';
  if (['in-progress', 'in progress', 'answered'].includes(value)) return 'in-progress';
  return 'initiated';
}

async function initiateV1Call({ user, reminder }) {
  const sid = requireValue(config.exotel.sid, 'EXOTEL_SID is not configured.');
  const body = new URLSearchParams({
    From: toExotelMobile(user.phoneNumber),
    CallerId: config.exotel.callerId,
    CallType: 'trans',
    Url: webhookUrl(`/api/webhooks/exotel/voice/${reminder._id}`),
    StatusCallback: webhookUrl('/api/webhooks/exotel/status'),
    TimeOut: '60'
  });
  const { text } = await providerRequest(
    `${config.exotel.baseUrl}/v1/Accounts/${sid}/Calls/connect`,
    {
      method: 'POST',
      headers: {
        Authorization: authorization(),
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body
    },
    'Exotel rejected the outbound call.'
  );
  const call = parseCallXml(text);
  if (!call.callSid) throw httpError(502, 'Exotel did not return a call SID.');
  return { ...call, callStatus: normalizeCallStatus(call.status), provider: 'v1' };
}

async function initiateLegCall({ user, reminder }) {
  const sid = requireValue(config.exotel.sid, 'EXOTEL_SID is not configured.');
  const { text } = await providerRequest(
    `${config.exotel.legsBaseUrl}/v2/accounts/${sid}/legs`,
    {
      method: 'POST',
      headers: {
        Authorization: authorization(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contact_uri: user.phoneNumber,
        exophone: config.exotel.callerId,
        leg_event_endpoint: webhookUrl(`/api/webhooks/exotel/events?reminder=${reminder._id}`)
      })
    },
    'Exotel could not create the outbound call leg.'
  );
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw httpError(502, 'Exotel returned an invalid leg creation response.');
  }
  const data = payload.data || payload;
  if (!data.leg_sid) throw httpError(502, 'Exotel did not return a leg SID.');
  return {
    callSid: data.leg_sid,
    status: data.state,
    callStatus: normalizeCallStatus(data.state),
    provider: 'legs'
  };
}

export async function initiateCall({ user, reminder }) {
  if (!exotelConfigured()) {
    throw httpError(503, 'Exotel is not fully configured. Add the Exotel credentials, caller ID, webhook secret, and PUBLIC_BASE_URL.');
  }
  if (config.exotel.voiceMode === 'v1') return initiateV1Call({ user, reminder });
  return initiateLegCall({ user, reminder });
}

async function getV1CallDetails(callSid) {
  const sid = requireValue(config.exotel.sid, 'EXOTEL_SID is not configured.');
  const { text } = await providerRequest(
    `${config.exotel.baseUrl}/v1/Accounts/${sid}/Calls/${encodeURIComponent(callSid)}`,
    { headers: { Authorization: authorization() } },
    'Could not retrieve Exotel call details.'
  );
  const call = parseCallXml(text);
  return { ...call, callStatus: normalizeCallStatus(call.status), provider: 'v1' };
}

async function getLegDetails(callSid) {
  const sid = requireValue(config.exotel.sid, 'EXOTEL_SID is not configured.');
  const { text } = await providerRequest(
    `${config.exotel.legsBaseUrl}/v2/accounts/${sid}/legs/${encodeURIComponent(callSid)}`,
    { headers: { Authorization: authorization() } },
    'Could not retrieve Exotel leg details.'
  );
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw httpError(502, 'Exotel returned invalid leg details.');
  }
  const data = payload.data || payload;
  return {
    callSid: data.leg_sid || callSid,
    status: data.state,
    duration: Number(data.duration || data.on_call_duration || 0),
    recordingUrl: data.recording_url || '',
    callStatus: normalizeCallStatus(data.state),
    provider: 'legs'
  };
}

export async function getCallDetails(callSid, provider = config.exotel.voiceMode) {
  if (!exotelConfigured()) throw httpError(503, 'Exotel is not configured.');
  if (provider === 'v1' || config.exotel.voiceMode === 'v1') return getV1CallDetails(callSid);
  return getLegDetails(callSid);
}

export async function sendLegAction(legSid, exoml) {
  if (!exotelConfigured()) throw httpError(503, 'Exotel is not configured.');
  const sid = requireValue(config.exotel.sid, 'EXOTEL_SID is not configured.');
  await providerRequest(
    `${config.exotel.legsBaseUrl}/v2/accounts/${sid}/legs/${encodeURIComponent(legSid)}/actions`,
    {
      method: 'POST',
      headers: {
        Authorization: authorization(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ exoml })
    },
    'Exotel rejected the ExoML action.'
  );
  return true;
}
