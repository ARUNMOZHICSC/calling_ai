import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { normalizeIndianPhone, toExotelMobile } from '../utils/phone.js';
import { escapeXml, parseXmlValue, say, xmlResponse } from '../utils/xml.js';
import { isQuietHours, nextOutsideQuietHours, dayRange } from '../utils/time.js';
import { getCallDetails, initiateCall, normalizeCallStatus, sendLegAction } from '../services/exotel.js';
import { config } from '../config/index.js';
import { nextRecurrence } from '../services/reminders.js';
import { extractJson } from '../services/mistral.js';
import { toolDefinitions } from '../tools/definitions.js';
import { toolSchemas } from '../tools/schemas.js';
import app from '../app.js';
import User from '../models/User.js';
import Task from '../models/Task.js';
import PendingAction from '../models/PendingAction.js';

test('Indian phone numbers are normalized and validated', () => {
  assert.equal(normalizeIndianPhone('98765 43210'), '+919876543210');
  assert.equal(normalizeIndianPhone('+91 9876543210'), '+919876543210');
  assert.equal(toExotelMobile('9876543210'), '09876543210');
  assert.throws(() => normalizeIndianPhone('12345'), /valid 10-digit Indian mobile/);
});

test('ExoML values are escaped and provider values are parsed', () => {
  assert.equal(escapeXml('<Hello & "JARVIS">'), '&lt;Hello &amp; &quot;JARVIS&quot;&gt;');
  assert.match(xmlResponse(say('Hello', 'ta')), /<Say language="ta">Hello<\/Say>/);
  assert.equal(parseXmlValue('<TwilioResponse><Call><Sid>abc123</Sid></Call></TwilioResponse>', 'Sid'), 'abc123');
});

test('call statuses are mapped without assuming provider success', () => {
  assert.equal(normalizeCallStatus('completed'), 'completed');
  assert.equal(normalizeCallStatus('no-answer'), 'no-answer');
  assert.equal(normalizeCallStatus('answered'), 'in-progress');
  assert.equal(normalizeCallStatus('queued'), 'initiated');
});

test('quiet hours cross midnight and reschedule to the next allowed time', () => {
  const night = new Date('2026-01-01T20:00:00Z');
  assert.equal(isQuietHours(night, 'Asia/Kolkata', '22:00', '06:00'), true);
  const daytime = new Date('2026-01-01T04:00:00Z');
  assert.equal(isQuietHours(daytime, 'Asia/Kolkata', '22:00', '06:00'), false);
  const next = nextOutsideQuietHours(night, 'Asia/Kolkata', '22:00', '06:00');
  assert.equal(isQuietHours(next, 'Asia/Kolkata', '22:00', '06:00'), false);
});

test('day ranges use the requested timezone', () => {
  const { start, end } = dayRange(new Date('2026-01-01T12:00:00Z'), 'Asia/Kolkata');
  assert.equal(start.toISOString(), '2025-12-31T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-01-01T18:30:00.000Z');
});

test('daily and custom cron recurrence produce future dates', () => {
  const current = new Date('2026-01-01T00:00:00Z');
  assert.equal(nextRecurrence(current, 'daily').toISOString(), '2026-01-02T00:00:00.000Z');
  assert.equal(nextRecurrence(current, 'custom', '0 9 * * *').toISOString(), '2026-01-01T09:00:00.000Z');
  assert.equal(nextRecurrence(current, 'custom', ''), null);
});

test('Mistral JSON extraction accepts fenced structured output', () => {
  assert.deepEqual(extractJson('```json\n{"score": 80}\n```'), { score: 80 });
  assert.deepEqual(extractJson('Result: [{"question":"Q"}]'), [{ question: 'Q' }]);
});

test('all agent tools are present and do not accept user IDs', () => {
  const expected = ['add_task', 'update_task', 'delete_task', 'complete_task', 'get_today_tasks', 'get_pending_tasks', 'create_reminder', 'update_reminder', 'schedule_phone_call', 'get_call_history', 'save_study_progress', 'generate_study_plan', 'create_quiz', 'evaluate_answer', 'generate_daily_report'];
  assert.deepEqual(toolDefinitions.map((item) => item.function.name), expected);
  for (const definition of toolDefinitions) {
    assert.equal(definition.function.parameters.properties.userId, undefined);
    assert.equal(definition.function.parameters.additionalProperties, false);
  }
  assert.deepEqual(toolDefinitions.find((item) => item.function.name === 'update_task').function.parameters.required, ['taskId']);
});

test('tool argument schemas enforce ownership-safe input and confirmation', () => {
  assert.equal(toolSchemas.add_task.safeParse({ title: 'Study React', category: 'study' }).success, true);
  assert.equal(toolSchemas.add_task.safeParse({ title: 'Study React', userId: 'other-user' }).success, false);
  assert.equal(toolSchemas.delete_task.safeParse({ taskId: '0123456789abcdef01234567' }).success, true);
  assert.equal(toolSchemas.delete_task.safeParse({ taskId: '0123456789abcdef01234567', confirm: true }).success, false);
  assert.equal(toolSchemas.schedule_phone_call.safeParse({ title: 'Call me', scheduledAt: '2026-01-01T09:00:00Z' }).success, true);
});


test('v2 Legs API uses signed events and parses provider responses', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalExotel = { ...config.exotel };
  const originalPublicBaseUrl = config.publicBaseUrl;
  Object.assign(config.exotel, {
    apiKey: 'test-key',
    apiToken: 'test-token',
    sid: 'AC_TEST',
    callerId: '+919800000000',
    webhookSecret: 'test-webhook-secret',
    legsBaseUrl: 'https://cpaas-api.in.exotel.com',
    voiceMode: 'legs'
  });
  config.publicBaseUrl = 'https://api.example.com';
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    return new Response(JSON.stringify({ data: { leg_sid: 'LM_TEST', state: 'initiated', duration: 0 } }), {
      status: 202,
      headers: { 'Content-Type': 'application/json' }
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    Object.assign(config.exotel, originalExotel);
    config.publicBaseUrl = originalPublicBaseUrl;
  });

  const result = await initiateCall({
    user: { phoneNumber: '+919876543210' },
    reminder: { _id: '0123456789abcdef01234567' }
  });
  assert.equal(result.callSid, 'LM_TEST');
  assert.equal(result.provider, 'legs');
  const creation = JSON.parse(requests[0].options.body);
  assert.equal(creation.contact_uri, '+919876543210');
  assert.match(creation.leg_event_endpoint, /reminder=0123456789abcdef01234567/);
  assert.match(creation.leg_event_endpoint, /token=test-webhook-secret/);

  await sendLegAction('LM_TEST', '<Flow><Hangup/></Flow>');
  assert.match(requests[1].url, /\/v2\/accounts\/AC_TEST\/legs\/LM_TEST\/actions$/);
  assert.equal(JSON.parse(requests[1].options.body).exoml, '<Flow><Hangup/></Flow>');

  const details = await getCallDetails('LM_TEST', 'legs');
  assert.equal(details.callStatus, 'initiated');
  assert.equal(details.provider, 'legs');
});


test('Mongoose schemas validate account, task, and pending confirmation documents', async () => {
  const user = new User({ name: 'Test', email: 'test@example.com', phoneNumber: '+919876543210', passwordHash: 'hash' });
  await user.validate();
  const task = new Task({ user: user._id, title: 'Task', dedupeKey: 'key' });
  await task.validate();
  const pending = new PendingAction({ user: user._id, sessionId: 'session', action: 'delete_task', resourceId: String(task._id), expiresAt: new Date(Date.now() + 1000) });
  await pending.validate();
});

test('health endpoint responds without database or external credentials', async (t) => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  const response = await fetch(`http://127.0.0.1:${address.port}/api/health`);
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.status, 'ok');
  assert.equal(typeof payload.aiConfigured, 'boolean');
  assert.equal(typeof payload.exotelConfigured, 'boolean');
});
