import User from '../models/User.js';
import Task from '../models/Task.js';
import CallHistory from '../models/CallHistory.js';
import { createTask, updateTask, completeTask } from '../services/tasks.js';
import { createReminder, updateReminder } from '../services/reminders.js';
import { saveStudyProgress, generateStudyPlan, createQuiz, evaluateAnswer } from '../services/study.js';
import { generateDailyReport } from '../services/analytics.js';
import { dayRange } from '../utils/time.js';
import { httpError } from '../utils/httpError.js';
import { audit } from '../middleware/audit.js';
import { requestDeletion } from '../services/confirmations.js';
import { toolSchemas } from './schemas.js';

async function userContext(userId) {
  const user = await User.findById(userId);
  if (!user) throw httpError(401, 'User account not found.');
  return user;
}

function clean(input) {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined));
}

const handlers = {
  async add_task({ userId, args }) {
    const task = await createTask(userId, clean(args));
    await audit(userId, 'task.created', 'task', task._id);
    return task;
  },
  async update_task({ userId, args }) {
    const { taskId, ...changes } = args;
    const task = await updateTask(userId, taskId, clean(changes));
    await audit(userId, 'task.updated', 'task', taskId);
    return task;
  },
  async delete_task({ userId, args, sessionId }) {
    const task = await requestDeletion({ userId, sessionId: sessionId || 'default', taskId: args.taskId });
    return { confirmationRequired: true, taskId: task._id, message: `Ask the user to confirm before deleting “${task.title}”.` };
  },
  async complete_task({ userId, args }) {
    const task = await completeTask(userId, args.taskId);
    await audit(userId, 'task.completed', 'task', args.taskId);
    return task;
  },
  async get_today_tasks({ user, userId }) {
    const { start, end } = dayRange(new Date(), user.timezone);
    return Task.find({ user: userId, dueDate: { $gte: start, $lt: end } }).sort({ dueDate: 1 });
  },
  async get_pending_tasks({ userId, args }) {
    const filter = { user: userId, status: { $ne: 'completed' } };
    if (args.overdue) filter.dueDate = { $lt: new Date() };
    return Task.find(filter).sort({ dueDate: 1, priority: -1 });
  },
  async create_reminder({ user, userId, args }) {
    const input = clean(args);
    if (input.reminderType === 'phone' && (!user.consent?.calls || !user.notificationSettings?.callsEnabled)) {
      throw httpError(403, 'Enable phone-call consent and notifications before scheduling a phone reminder.');
    }
    if (input.taskId) input.task = input.taskId;
    delete input.taskId;
    const reminder = await createReminder(userId, input);
    await audit(userId, 'reminder.created', 'reminder', reminder._id);
    return reminder;
  },
  async update_reminder({ userId, args }) {
    const { reminderId, taskId, ...changes } = args;
    if (taskId) changes.task = taskId;
    const reminder = await updateReminder(userId, reminderId, clean(changes));
    await audit(userId, 'reminder.updated', 'reminder', reminderId);
    return reminder;
  },
  async schedule_phone_call({ user, userId, args }) {
    if (!user.consent?.calls || !user.notificationSettings?.callsEnabled) {
      throw httpError(403, 'Enable phone-call consent and notifications before scheduling a call.');
    }
    const reminder = await createReminder(userId, {
      title: args.title,
      message: args.message,
      scheduledAt: args.scheduledAt,
      recurrence: args.recurrence || 'none',
      recurrenceRule: args.recurrenceRule,
      task: args.taskId,
      reminderType: 'phone'
    });
    await audit(userId, 'phone_call.scheduled', 'reminder', reminder._id);
    return { ...reminder.toObject(), note: 'Call is scheduled; provider confirmation is required before reporting it as answered.' };
  },
  async get_call_history({ userId, args }) {
    return CallHistory.find({ user: userId }).sort({ createdAt: -1 }).limit(args.limit || 20);
  },
  async save_study_progress({ userId, args }) {
    return saveStudyProgress({ userId, ...args });
  },
  async generate_study_plan({ user, userId, args }) {
    return generateStudyPlan({ userId, ...args, language: user.preferredLanguage });
  },
  async create_quiz({ user, userId, args }) {
    return createQuiz({ userId, ...args, language: user.preferredLanguage });
  },
  async evaluate_answer({ user, userId, args }) {
    return evaluateAnswer({ userId, ...args, language: user.preferredLanguage });
  },
  async generate_daily_report({ user, userId }) {
    return generateDailyReport(userId, user.preferredLanguage);
  }
};

export async function executeTool(name, userId, rawArgs, context = {}) {
  const handler = handlers[name];
  const schema = toolSchemas[name];
  if (!handler || !schema) throw httpError(400, `Unknown agent tool: ${name}`);
  const args = schema.parse(rawArgs || {});
  const user = await userContext(userId);
  return handler({ user, userId, args, ...context });
}

export const toolNames = Object.keys(handlers);
