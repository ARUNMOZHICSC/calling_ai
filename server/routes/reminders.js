import { Router } from 'express';
import { z } from 'zod';
import Reminder from '../models/Reminder.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createReminder, updateReminder, getOwnedReminder } from '../services/reminders.js';
import { processReminder } from '../schedulers/reminders.js';
import { audit } from '../middleware/audit.js';
import { httpError } from '../utils/httpError.js';

const router = Router();
router.use(requireAuth);

const reminderSchema = z.object({
  title: z.string().trim().min(1).max(240),
  message: z.string().max(4000).optional(),
  scheduledAt: z.coerce.date(),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly', 'custom']).optional(),
  recurrenceRule: z.string().max(200).optional(),
  reminderType: z.enum(['in_app', 'phone']).optional(),
  taskId: z.string().regex(/^[a-f\d]{24}$/i).optional()
}).strict();
const reminderUpdate = reminderSchema.partial().extend({ status: z.enum(['pending', 'cancelled']).optional() }).strict();

router.get('/', asyncHandler(async (req, res) => {
  const reminders = await Reminder.find({ user: req.userId }).sort({ scheduledAt: 1 }).limit(200);
  res.json({ reminders });
}));

router.post('/', validate(reminderSchema), asyncHandler(async (req, res) => {
  if (req.body.reminderType === 'phone') {
    const user = await User.findById(req.userId);
    if (!user.consent?.calls || !user.notificationSettings?.callsEnabled) throw httpError(403, 'Enable phone-call consent and notifications before scheduling a phone reminder.');
  }
  const input = { ...req.body, task: req.body.taskId };
  delete input.taskId;
  const reminder = await createReminder(req.userId, input);
  await audit(req.userId, 'reminder.created', 'reminder', reminder._id);
  res.status(201).json({ reminder });
}));

router.patch('/:id', validate(reminderUpdate), asyncHandler(async (req, res) => {
  const input = { ...req.body, task: req.body.taskId };
  delete input.taskId;
  const reminder = await updateReminder(req.userId, req.params.id, input);
  await audit(req.userId, 'reminder.updated', 'reminder', reminder._id);
  res.json({ reminder });
}));

router.post('/:id/run', asyncHandler(async (req, res) => {
  await getOwnedReminder(req.userId, req.params.id);
  const reminder = await processReminder(req.params.id);
  if (!reminder) return res.status(409).json({ error: 'Reminder is not pending or could not be claimed.' });
  res.json({ reminder });
}));

export default router;
