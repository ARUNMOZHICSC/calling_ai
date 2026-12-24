import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { config, isProduction, requireValue } from '../config/index.js';
import CallHistory from '../models/CallHistory.js';
import Reminder from '../models/Reminder.js';
import User from '../models/User.js';
import Task from '../models/Task.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { getCallDetails, normalizeCallStatus, sendLegAction } from '../services/exotel.js';
import { completeTask, updateTask } from '../services/tasks.js';
import { createReminder } from '../services/reminders.js';
import { handleCallFailure } from '../schedulers/reminders.js';
import { emitToUser } from '../services/realtime.js';
import { escapeXml, say, xmlResponse } from '../utils/xml.js';

const router = Router();

function verifySecret(req, res, next) {
  try {
    const expected = requireValue(config.exotel.webhookSecret, 'EXOTEL_WEBHOOK_SECRET is not configured.');
    const provided = req.query.token || req.get('x-jarvis-webhook-secret') || req.get('authorization') || '';
    const expectedBuffer = Buffer.from(String(expected));
    const providedBuffer = Buffer.from(String(provided));
    if (expectedBuffer.length !== providedBuffer.length || !timingSafeEqual(expectedBuffer, providedBuffer)) {
      throw httpError(401, 'Invalid webhook signature.');
    }
    next();
  } catch (error) {
    next(error);
  }
}

function xml(res, body, status = 200) {
  return res.status(status).type('text/xml').send(xmlResponse(body));
}

function publicWebhookUrl(path) {
  const base = requireValue(config.publicBaseUrl, 'PUBLIC_BASE_URL is required for voice webhooks.');
  const secret = requireValue(config.exotel.webhookSecret, 'EXOTEL_WEBHOOK_SECRET is required for voice webhooks.');
  const url = new URL(path, base);
  if (isProduction && url.protocol !== 'https:') throw httpError(503, 'PUBLIC_BASE_URL must use HTTPS in production.');
  url.searchParams.set('token', secret);
  return url.toString();
}

async function findCall(reminderId, callSid) {
  if (callSid) {
    const bySid = await CallHistory.findOne({ callSid });
    if (bySid) return bySid;
  }
  return CallHistory.findOne({ reminder: reminderId }).sort({ createdAt: -1 });
}

function promptText(reminder, call) {
  const message = call?.aiMessage || reminder.message || reminder.title;
  return `${message} Press 1 if the task is completed, 2 to postpone, 3 to remind me later, or 9 to repeat.`;
}

function responseForPrompt(reminder, call, user) {
  const language = user.preferredLanguage === 'ta' ? 'ta' : 'en';
  const action = publicWebhookUrl(`/api/webhooks/exotel/voice/${reminder._id}`);
  return xmlResponse(`<Gather numDigits="1" action="${escapeXml(action)}" method="POST" timeout="5">${say(promptText(reminder, call), language)}</Gather>${say('No input received. Goodbye.', language)}<Hangup/>`);
}

function startSay(text, language) {
  return `<StartSay language="${escapeXml(language)}">${escapeXml(text)}</StartSay>`;
}

function legGatherFlow(reminder, call, user) {
  const language = user.preferredLanguage === 'ta' ? 'ta' : 'en';
  return `<?xml version="1.0" encoding="UTF-8"?><Flow><Gather numDigits="1" timeoutInSec="5">${startSay(promptText(reminder, call), language)}</Gather></Flow>`;
}

function legMessageFlow(text, language) {
  return `<?xml version="1.0" encoding="UTF-8"?><Flow>${startSay(text, language)}<Hangup/></Flow>`;
}

async function scheduleFollowUp(reminder, user, when, title) {
  return createReminder(String(user._id), {
    task: reminder.task,
    title,
    message: reminder.message,
    scheduledAt: when,
    recurrence: 'none',
    reminderType: 'phone'
  });
}

async function handleResponse(reminder, call, user, value, format = 'response') {
  const normalized = String(value || '').trim().toLowerCase();
  const language = user.preferredLanguage === 'ta' ? 'ta' : 'en';
  call.transcript.push(`Response: ${value}`);
  let confirmation = language === 'ta' ? 'நான் அதை புரிந்து கொள்ளவில்லை.' : 'I did not understand that response.';
  let shouldRepeat = false;

  if (normalized === '9' || normalized.includes('repeat')) {
    shouldRepeat = true;
  } else if (normalized === '1' || normalized.includes('completed') || normalized.includes('done')) {
    if (reminder.task) await completeTask(String(user._id), String(reminder.task));
    confirmation = language === 'ta' ? 'உங்கள் பணி நிறைவு செய்யப்பட்டதாக குறிக்கப்பட்டுள்ளது.' : 'Your task has been marked as completed.';
  } else if (normalized === '2' || normalized.includes('postpone') || normalized.includes('later today')) {
    if (reminder.task) {
      const task = await Task.findOne({ _id: reminder.task, user: user._id });
      if (task) {
        const due = new Date(task.dueDate || Date.now());
        due.setDate(due.getDate() + 1);
        await updateTask(String(user._id), String(task._id), { dueDate: due });
      }
    }
    await scheduleFollowUp(reminder, user, new Date(Date.now() + 24 * 60 * 60 * 1000), `Postponed: ${reminder.title}`);
    confirmation = language === 'ta' ? 'நாளைக்கு நினைவூட்டல் அமைக்கப்பட்டது.' : 'I scheduled the reminder for tomorrow.';
  } else if (normalized === '3' || normalized.includes('remind me later') || normalized.includes('remind later')) {
    await scheduleFollowUp(reminder, user, new Date(Date.now() + 60 * 60 * 1000), `Follow-up: ${reminder.title}`);
    confirmation = language === 'ta' ? 'ஒரு மணி நேரத்தில் மீண்டும் நினைவூட்டுகிறேன்.' : 'I will remind you again in one hour.';
  }

  call.markModified('transcript');
  await call.save();
  emitToUser(user._id, 'jarvis:call-response', { callId: call._id, response: value });
  if (format === 'flow') {
    if (shouldRepeat) return legGatherFlow(reminder, call, user);
    return legMessageFlow(confirmation, language);
  }
  if (shouldRepeat) return responseForPrompt(reminder, call, user);
  return xmlResponse(`${say(confirmation, language)}<Hangup/>`);
}

async function processLegEvent(event, reminderId) {
  const legSid = event?.data?.leg_sid;
  if (!legSid) return;
  const call = await CallHistory.findOne({ callSid: legSid })
    || (reminderId ? await CallHistory.findOne({ reminder: reminderId }).sort({ createdAt: -1 }) : null);
  if (!call) return;
  const eventName = event.event_name;
  const state = event.data?.state;

  if (['leg_connecting', 'leg_ringing'].includes(eventName)) {
    call.callStatus = normalizeCallStatus(state || (eventName === 'leg_ringing' ? 'ringing' : 'initiated'));
    await call.save();
    emitToUser(call.user, 'jarvis:call-updated', { callId: call._id, status: call.callStatus });
    return;
  }

  if (eventName === 'leg_answered') {
    call.callStatus = 'in-progress';
    await call.save();
    const reminder = await Reminder.findById(call.reminder);
    const user = await User.findById(call.user);
    if (reminder && user) await sendLegAction(legSid, legGatherFlow(reminder, call, user));
    emitToUser(call.user, 'jarvis:call-updated', { callId: call._id, status: call.callStatus });
    return;
  }

  if (eventName === 'gather_success') {
    const reminder = await Reminder.findById(call.reminder);
    const user = await User.findById(call.user);
    const response = event.event_data?.data?.digits
      || event.event_data?.data?.speech
      || event.event_data?.digits
      || event.data?.digits;
    if (reminder && user && response) {
      const flow = await handleResponse(reminder, call, user, response, 'flow');
      await sendLegAction(legSid, flow);
    }
    return;
  }

  if (['gather_failed', 'gather_interrupted', 'play_failed_to_start'].includes(eventName)) {
    const user = await User.findById(call.user);
    if (user) await sendLegAction(legSid, legMessageFlow('No input received. Goodbye.', user.preferredLanguage === 'ta' ? 'ta' : 'en'));
    return;
  }

  if (['leg_terminated', 'leg_failed_to_create'].includes(eventName)) {
    const details = await getCallDetails(legSid, 'legs');
    const user = await User.findById(call.user);
    call.callStatus = details.callStatus;
    call.callDuration = details.duration || call.callDuration;
    if (user.consent?.recordings && details.recordingUrl) call.recordingUrl = details.recordingUrl;
    await call.save();
    emitToUser(call.user, 'jarvis:call-updated', { callId: call._id, status: call.callStatus });
    if (['failed', 'busy', 'no-answer'].includes(call.callStatus) && call.reminder) {
      const reminder = await Reminder.findById(call.reminder);
      if (reminder && ['processing', 'sent'].includes(reminder.status)) {
        await handleCallFailure(reminder, user, new Error(`Exotel leg ${call.callStatus}.`));
      }
    }
  }
}

router.post('/exotel/events', verifySecret, (req, res) => {
  res.sendStatus(200);
  processLegEvent(req.body, req.query.reminder).catch((error) => console.error('Exotel leg event failed', error.message));
});

router.post('/exotel/status', verifySecret, asyncHandler(async (req, res) => {
  const callSid = req.body.CallSid || req.body.CallSID || req.query.CallSid;
  if (!callSid) throw httpError(400, 'CallSid is required.');
  const call = await CallHistory.findOne({ callSid });
  if (!call) throw httpError(404, 'Call record not found.');
  const user = await User.findById(call.user);
  call.callStatus = normalizeCallStatus(req.body.Status || req.body.EventType || call.callStatus);
  call.callDuration = Number(req.body.Duration || req.body.ConversationDuration || call.callDuration || 0);
  if (user.consent?.recordings && req.body.RecordingUrl) call.recordingUrl = req.body.RecordingUrl;
  await call.save();
  emitToUser(call.user, 'jarvis:call-updated', { callId: call._id, status: call.callStatus });
  if (['failed', 'busy', 'no-answer'].includes(call.callStatus) && call.reminder) {
    const reminder = await Reminder.findById(call.reminder);
    if (reminder && ['processing', 'sent'].includes(reminder.status)) {
      await handleCallFailure(reminder, user, new Error(`Exotel call ${call.callStatus}.`));
    }
  }
  res.json({ received: true });
}));

router.post('/exotel/voice/:reminderId', verifySecret, asyncHandler(async (req, res) => {
  const reminder = await Reminder.findById(req.params.reminderId);
  if (!reminder) return xml(res, say('Reminder not found.'), 404);
  const user = await User.findById(reminder.user);
  if (!user) return xml(res, say('User not found.'), 404);
  const callSid = req.body.CallSid || req.query.CallSid;
  const call = await findCall(reminder._id, callSid);
  if (!call) return xml(res, say('Call record not found.'), 404);
  const digits = req.body.DigitsPressed || req.body.Digits || req.body.digit || req.query.DigitsPressed;
  const speech = req.body.SpeechResult || req.body.Transcript || req.query.SpeechResult;
  if (digits || speech) {
    const body = await handleResponse(reminder, call, user, digits || speech);
    return res.type('text/xml').send(body);
  }
  res.type('text/xml').send(responseForPrompt(reminder, call, user));
}));

export default router;
