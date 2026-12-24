import { z } from 'zod';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid resource ID');
const date = z.coerce.date();
const category = z.enum(['coding', 'study', 'college', 'interview', 'personal', 'projects', 'other']);
const priority = z.enum(['low', 'medium', 'high']);
const recurrence = z.enum(['none', 'daily', 'weekly', 'monthly', 'custom']);

const taskFields = {
  title: z.string().trim().min(1).max(240).optional(),
  description: z.string().max(4000).optional(),
  category: category.optional(),
  priority: priority.optional(),
  dueDate: date.optional(),
  recurringRule: z.enum(['none', 'daily', 'weekly', 'monthly']).optional()
};

const reminderFields = {
  title: z.string().trim().min(1).max(240).optional(),
  message: z.string().max(4000).optional(),
  scheduledAt: date.optional(),
  recurrence: recurrence.optional(),
  recurrenceRule: z.string().max(200).optional(),
  reminderType: z.enum(['in_app', 'phone']).optional(),
  taskId: objectId.optional()
};

export const toolSchemas = {
  add_task: z.object({ ...taskFields, title: taskFields.title.unwrap() }).strict(),
  update_task: z.object({ taskId: objectId, ...taskFields }).strict(),
  delete_task: z.object({ taskId: objectId }).strict(),
  complete_task: z.object({ taskId: objectId }).strict(),
  get_today_tasks: z.object({}).strict(),
  get_pending_tasks: z.object({ overdue: z.boolean().optional() }).strict(),
  create_reminder: z.object({ ...reminderFields, title: reminderFields.title.unwrap(), scheduledAt: reminderFields.scheduledAt.unwrap() }).strict(),
  update_reminder: z.object({ reminderId: objectId, ...reminderFields, status: z.enum(['pending', 'cancelled']).optional() }).strict(),
  schedule_phone_call: z.object({
    title: z.string().trim().min(1).max(240),
    message: z.string().max(4000).optional(),
    scheduledAt: date,
    recurrence: recurrence.optional(),
    recurrenceRule: z.string().max(200).optional(),
    taskId: objectId.optional()
  }).strict(),
  get_call_history: z.object({ limit: z.number().int().min(1).max(50).optional() }).strict(),
  save_study_progress: z.object({
    subject: z.string().trim().min(1).max(120),
    topic: z.string().trim().min(1).max(240),
    completedLessons: z.array(z.string().max(240)).max(100).optional(),
    studyDuration: z.number().min(0).max(100000).optional(),
    performance: z.number().min(0).max(100).optional(),
    weakTopics: z.array(z.string().max(240)).max(100).optional()
  }).strict(),
  generate_study_plan: z.object({ subject: z.string().trim().min(1).max(120), days: z.number().int().min(1).max(30).optional() }).strict(),
  create_quiz: z.object({
    subject: z.string().trim().min(1).max(120),
    topic: z.string().trim().min(1).max(240),
    count: z.number().int().min(1).max(10).optional(),
    difficulty: z.enum(['easy', 'medium', 'hard']).optional()
  }).strict(),
  evaluate_answer: z.object({
    subject: z.string().trim().min(1).max(120),
    topic: z.string().trim().min(1).max(240),
    question: z.string().trim().min(1).max(4000),
    answer: z.string().trim().min(1).max(8000),
    expectedAnswer: z.string().max(4000).optional()
  }).strict(),
  generate_daily_report: z.object({}).strict()
};
