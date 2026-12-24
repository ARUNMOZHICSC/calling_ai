import { createHash } from 'node:crypto';
import Task from '../models/Task.js';
import { httpError } from '../utils/httpError.js';
import { dayRange } from '../utils/time.js';

export function taskDedupeKey(input) {
  return createHash('sha256').update([
    input.title?.trim().toLowerCase(),
    input.dueDate ? new Date(input.dueDate).toISOString() : '',
    input.recurringRule || 'none',
    input.category || 'other'
  ].join('|')).digest('hex');
}

export async function createTask(userId, input) {
  const dedupeKey = taskDedupeKey(input);
  const existing = await Task.findOne({ user: userId, dedupeKey });
  if (existing) throw httpError(409, 'This task has already been added.', { task: existing });
  try {
    return await Task.create({ ...input, user: userId, dedupeKey });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, 'This task has already been added.');
    throw error;
  }
}

export async function listTasks(userId, query = {}) {
  const filter = { user: userId };
  if (query.status) filter.status = query.status;
  if (query.category) filter.category = query.category;
  if (query.today) {
    const { start, end } = dayRange(new Date(), query.timezone || 'Asia/Kolkata');
    filter.dueDate = { $gte: start, $lt: end };
  }
  if (query.overdue) filter.dueDate = { $lt: new Date() };
  return Task.find(filter).sort({ dueDate: 1, createdAt: -1 }).limit(Math.min(Number(query.limit) || 100, 200));
}

export async function getOwnedTask(userId, taskId) {
  const task = await Task.findOne({ _id: taskId, user: userId });
  if (!task) throw httpError(404, 'Task not found.');
  return task;
}

function nextDueDate(date, recurrence) {
  if (!date || recurrence === 'none') return null;
  const next = new Date(date);
  if (recurrence === 'daily') next.setDate(next.getDate() + 1);
  if (recurrence === 'weekly') next.setDate(next.getDate() + 7);
  if (recurrence === 'monthly') next.setMonth(next.getMonth() + 1);
  return next;
}

export async function updateTask(userId, taskId, input) {
  const task = await getOwnedTask(userId, taskId);
  const allowed = ['title', 'description', 'category', 'priority', 'status', 'dueDate', 'recurringRule'];
  for (const key of allowed) {
    if (input[key] !== undefined) task[key] = input[key];
  }
  if (input.status === 'completed' && task.status !== 'completed') task.completedAt = new Date();
  if (input.status && input.status !== 'completed') task.completedAt = undefined;
  task.dedupeKey = taskDedupeKey(task);
  await task.save();
  return task;
}

export async function completeTask(userId, taskId) {
  const task = await getOwnedTask(userId, taskId);
  if (task.status !== 'completed') {
    task.status = 'completed';
    task.completedAt = new Date();
    await task.save();
  }
  const nextDate = nextDueDate(task.dueDate, task.recurringRule);
  if (nextDate) {
    try {
      await createTask(userId, {
        title: task.title,
        description: task.description,
        category: task.category,
        priority: task.priority,
        dueDate: nextDate,
        recurringRule: task.recurringRule
      });
    } catch (error) {
      if (error.status !== 409) throw error;
    }
  }
  return task;
}

export async function deleteTask(userId, taskId, confirmed) {
  if (confirmed !== true) throw httpError(409, 'Confirmation is required before deleting a task.', { confirmationRequired: true });
  const task = await getOwnedTask(userId, taskId);
  await task.deleteOne();
  return task;
}
