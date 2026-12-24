import { Router } from 'express';
import { z } from 'zod';
import Task from '../models/Task.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createTask, updateTask, deleteTask, completeTask } from '../services/tasks.js';
import { dayRange } from '../utils/time.js';
import { audit } from '../middleware/audit.js';
import { emitToUser } from '../services/realtime.js';

const router = Router();
router.use(requireAuth);

const taskCreate = z.object({
  title: z.string().trim().min(1).max(240),
  description: z.string().max(4000).optional(),
  category: z.enum(['coding', 'study', 'college', 'interview', 'personal', 'projects', 'other']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.coerce.date().optional(),
  recurringRule: z.enum(['none', 'daily', 'weekly', 'monthly']).optional()
}).strict();
const taskUpdate = taskCreate.partial().strict();

router.get('/', asyncHandler(async (req, res) => {
  const filter = { user: req.userId };
  if (['pending', 'in_progress', 'completed'].includes(req.query.status)) filter.status = req.query.status;
  if (['coding', 'study', 'college', 'interview', 'personal', 'projects', 'other'].includes(req.query.category)) filter.category = req.query.category;
  const user = await User.findById(req.userId);
  if (req.query.today === 'true') {
    const { start, end } = dayRange(new Date(), user.timezone);
    filter.dueDate = { $gte: start, $lt: end };
  } else if (req.query.overdue === 'true') {
    filter.dueDate = { $lt: new Date() };
  }
  const tasks = await Task.find(filter).sort({ dueDate: 1, createdAt: -1 }).limit(200);
  res.json({ tasks });
}));

router.post('/', validate(taskCreate), asyncHandler(async (req, res) => {
  const task = await createTask(req.userId, req.body);
  await audit(req.userId, 'task.created', 'task', task._id);
  emitToUser(req.userId, 'jarvis:task-created', { taskId: task._id });
  res.status(201).json({ task });
}));

router.patch('/:id', validate(taskUpdate), asyncHandler(async (req, res) => {
  const task = await updateTask(req.userId, req.params.id, req.body);
  await audit(req.userId, 'task.updated', 'task', task._id);
  emitToUser(req.userId, 'jarvis:task-updated', { taskId: task._id });
  res.json({ task });
}));

router.post('/:id/complete', asyncHandler(async (req, res) => {
  const task = await completeTask(req.userId, req.params.id);
  await audit(req.userId, 'task.completed', 'task', task._id);
  emitToUser(req.userId, 'jarvis:task-completed', { taskId: task._id });
  res.json({ task });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const task = await deleteTask(req.userId, req.params.id, req.query.confirm === 'true');
  await audit(req.userId, 'task.deleted', 'task', task._id);
  emitToUser(req.userId, 'jarvis:task-deleted', { taskId: task._id });
  res.json({ deleted: true, taskId: task._id });
}));

export default router;
