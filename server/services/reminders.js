import { createHash } from 'node:crypto';
import { CronExpressionParser } from 'cron-parser';
import Reminder from '../models/Reminder.js';
import Task from '../models/Task.js';
import { httpError } from '../utils/httpError.js';

export function reminderDedupeKey(input) {
  return createHash('sha256').update([
    input.title?.trim().toLowerCase(),
    new Date(input.scheduledAt).toISOString(),
    input.reminderType || 'in_app',
    input.task || ''
  ].join('|')).digest('hex');
}

export async function createReminder(userId, input) {
  if (input.recurrence === 'custom') {
    if (!input.recurrenceRule) throw httpError(400, 'A cron expression is required for custom recurrence.');
    try {
      CronExpressionParser.parse(input.recurrenceRule);
    } catch {
      throw httpError(400, 'Enter a valid five-part cron expression.');
    }
  }
  if (input.task) {
    const task = await Task.findOne({ _id: input.task, user: userId });
    if (!task) throw httpError(404, 'Task not found.');
  }
  const dedupeKey = reminderDedupeKey(input);
  const existing = await Reminder.findOne({ user: userId, dedupeKey, status: { $in: ['pending', 'processing'] } });
  if (existing) throw httpError(409, 'This reminder is already scheduled.', { reminder: existing });
  try {
    return await Reminder.create({ ...input, user: userId, dedupeKey });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'This reminder is already scheduled.');
    throw error;
  }
}

export async function getOwnedReminder(userId, reminderId) {
  const reminder = await Reminder.findOne({ _id: reminderId, user: userId });
  if (!reminder) throw httpError(404, 'Reminder not found.');
  return reminder;
}

export async function updateReminder(userId, reminderId, input) {
  if (input.recurrence === 'custom') {
    if (!input.recurrenceRule) throw httpError(400, 'A cron expression is required for custom recurrence.');
    try {
      CronExpressionParser.parse(input.recurrenceRule);
    } catch {
      throw httpError(400, 'Enter a valid five-part cron expression.');
    }
  }
  const reminder = await getOwnedReminder(userId, reminderId);
  for (const key of ['title', 'message', 'scheduledAt', 'recurrence', 'recurrenceRule', 'reminderType', 'status', 'task']) {
    if (input[key] !== undefined) reminder[key] = input[key];
  }
  if (input.status === 'pending') {
    reminder.nextAttemptAt = undefined;
    reminder.lastError = '';
  }
  reminder.dedupeKey = reminderDedupeKey(reminder);
  await reminder.save();
  return reminder;
}

export function nextRecurrence(date, recurrence, recurrenceRule) {
  if (recurrence === 'custom') {
    if (!recurrenceRule) return null;
    try {
      return CronExpressionParser.parse(recurrenceRule, { currentDate: new Date(date) }).next().toDate();
    } catch {
      return null;
    }
  }
  const next = new Date(date);
  if (recurrence === 'daily') next.setDate(next.getDate() + 1);
  else if (recurrence === 'weekly') next.setDate(next.getDate() + 7);
  else if (recurrence === 'monthly') next.setMonth(next.getMonth() + 1);
  else return null;
  return next;
}
