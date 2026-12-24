import cron from 'node-cron';
import Reminder from '../models/Reminder.js';
import User from '../models/User.js';
import Task from '../models/Task.js';
import CallHistory from '../models/CallHistory.js';
import { config } from '../config/index.js';
import { generateText } from '../services/mistral.js';
import { createReminder, nextRecurrence } from '../services/reminders.js';
import { getCallDetails, initiateCall } from '../services/exotel.js';
import { emitToUser } from '../services/realtime.js';
import { isQuietHours, nextOutsideQuietHours } from '../utils/time.js';

let running = false;
let reconciliationRunning = false;
let tasks = [];
let pollInterval;

async function generateCallMessage(user, reminder) {
  if (reminder.message) return reminder.message;
  const pendingTasks = await Task.find({ user: user._id, status: { $ne: 'completed' } })
    .select('title category dueDate')
    .limit(5)
    .lean();
  const taskText = pendingTasks.length
    ? pendingTasks.map((task) => `- ${task.title} (${task.category})`).join('\n')
    : 'No pending tasks.';
  return generateText({
    system: 'You write brief, warm phone reminders for a personal AI assistant. Keep the message under 45 seconds when spoken. Do not include menu instructions.',
    prompt: `User name: ${user.name}. Reminder: ${reminder.title}. Pending tasks:\n${taskText}`,
    language: user.preferredLanguage
  });
}

async function scheduleNextRecurrence(reminder) {
  const next = nextRecurrence(reminder.scheduledAt, reminder.recurrence, reminder.recurrenceRule);
  if (!next || next <= new Date()) return;
  try {
    await createReminder(String(reminder.user), {
      task: reminder.task,
      title: reminder.title,
      message: reminder.message,
      scheduledAt: next,
      recurrence: reminder.recurrence,
      recurrenceRule: reminder.recurrenceRule,
      reminderType: reminder.reminderType
    });
  } catch (error) {
    if (error.status !== 409) console.error('Recurrence scheduling failed', error.message);
  }
}

export async function handleCallFailure(reminder, user, error) {
  const maxRetries = user?.notificationSettings?.maxCallRetries ?? config.maxCallRetries;
  const canRetry = reminder.attemptCount <= maxRetries;
  const nextAttempt = new Date(Date.now() + (2 ** Math.max(reminder.attemptCount - 1, 0)) * 60 * 1000);
  reminder.status = canRetry ? 'pending' : 'failed';
  reminder.lastError = String(error.message || error).slice(0, 1000);
  if (canRetry) {
    reminder.scheduledAt = nextAttempt;
    reminder.nextAttemptAt = nextAttempt;
  }
  await reminder.save();
  emitToUser(user?._id || reminder.user, 'jarvis:call-failed', {
    reminderId: reminder._id,
    error: reminder.lastError,
    retryScheduled: canRetry,
    nextAttemptAt: canRetry ? nextAttempt : null
  });
}

export async function processReminder(reminderId) {
  const now = new Date();
  const reminder = await Reminder.findOneAndUpdate({
    _id: reminderId,
    status: 'pending',
    $or: [
      { nextAttemptAt: { $exists: false } },
      { nextAttemptAt: null },
      { nextAttemptAt: { $lte: now } }
    ]
  }, {
    $set: { status: 'processing', lastAttemptAt: now },
    $inc: { attemptCount: 1 }
  }, { new: true });
  if (!reminder) return null;

  const user = await User.findById(reminder.user);
  if (!user) {
    reminder.status = 'cancelled';
    await reminder.save();
    return reminder;
  }

  if (reminder.reminderType === 'phone' && (!user.consent?.calls || !user.notificationSettings?.callsEnabled)) {
    reminder.status = 'cancelled';
    reminder.lastError = 'Phone calls are disabled or consent has not been given.';
    await reminder.save();
    return reminder;
  }

  if (reminder.reminderType === 'phone' && isQuietHours(
    now,
    user.timezone || config.timezone,
    user.notificationSettings.quietHoursStart,
    user.notificationSettings.quietHoursEnd
  )) {
    const nextAllowed = nextOutsideQuietHours(
      now,
      user.timezone || config.timezone,
      user.notificationSettings.quietHoursStart,
      user.notificationSettings.quietHoursEnd
    );
    reminder.status = 'pending';
    reminder.scheduledAt = nextAllowed;
    reminder.nextAttemptAt = nextAllowed;
    await reminder.save();
    return reminder;
  }

  if (reminder.reminderType === 'in_app') {
    reminder.status = 'sent';
    await reminder.save();
    await scheduleNextRecurrence(reminder);
    emitToUser(user._id, 'jarvis:reminder', { reminderId: reminder._id, title: reminder.title });
    return reminder;
  }

  let call;
  try {
    const message = await generateCallMessage(user, reminder);
    call = await CallHistory.create({
      user: user._id,
      phoneNumber: user.phoneNumber,
      reminder: reminder._id,
      aiMessage: message,
      transcript: [message]
    });
    const result = await initiateCall({ user, reminder });
    call.callSid = result.callSid;
    call.provider = result.provider;
    call.callStatus = result.callStatus;
    await call.save();
    reminder.status = 'sent';
    reminder.lastError = '';
    await reminder.save();
    await scheduleNextRecurrence(reminder);
    emitToUser(user._id, 'jarvis:call-started', { callId: call._id, callSid: result.callSid, status: result.callStatus });
    return reminder;
  } catch (error) {
    if (call) {
      call.callStatus = 'failed';
      call.providerError = String(error.message || error).slice(0, 1000);
      await call.save();
    }
    await handleCallFailure(reminder, user, error);
    return reminder;
  }
}

export async function processDueReminders() {
  if (running) return;
  running = true;
  try {
    const now = new Date();
    const due = await Reminder.find({
      status: 'pending',
      scheduledAt: { $lte: now },
      $or: [
        { nextAttemptAt: { $exists: false } },
        { nextAttemptAt: null },
        { nextAttemptAt: { $lte: now } }
      ]
    }).select('_id').limit(20);
    for (const item of due) await processReminder(item._id);
  } finally {
    running = false;
  }
}

export async function reconcileCalls() {
  if (reconciliationRunning) return;
  reconciliationRunning = true;
  try {
    const staleBefore = new Date(Date.now() - 2 * 60 * 1000);
    const calls = await CallHistory.find({
      callSid: { $exists: true, $ne: null },
      callStatus: { $in: ['initiated', 'ringing', 'in-progress'] },
      createdAt: { $lt: staleBefore }
    }).limit(20);
    for (const call of calls) {
      try {
        const details = await getCallDetails(call.callSid, call.provider);
        call.callStatus = details.callStatus;
        call.callDuration = details.duration || call.callDuration;
        call.recordingUrl = details.recordingUrl || call.recordingUrl;
        await call.save();
        emitToUser(call.user, 'jarvis:call-updated', { callId: call._id, status: call.callStatus });
        if (['failed', 'busy', 'no-answer'].includes(call.callStatus) && call.reminder) {
          const reminder = await Reminder.findById(call.reminder);
          const user = await User.findById(call.user);
          if (reminder && ['processing', 'sent'].includes(reminder.status)) {
            await handleCallFailure(reminder, user, new Error(`Call ${call.callStatus}.`));
          }
        }
      } catch (error) {
        console.error('Call reconciliation failed', error.message);
      }
    }
  } finally {
    reconciliationRunning = false;
  }
}

export function startScheduler() {
  if (tasks.length) return;
  pollInterval = setInterval(() => processDueReminders().catch((error) => console.error('Reminder scheduler failed', error)), config.reminderPollIntervalMs);
  tasks = [
    cron.schedule('*/5 * * * *', () => reconcileCalls().catch((error) => console.error('Call reconciliation failed', error)))
  ];
}

export function stopScheduler() {
  if (pollInterval) clearInterval(pollInterval);
  pollInterval = undefined;
  tasks.forEach((task) => task.stop());
  tasks = [];
}
