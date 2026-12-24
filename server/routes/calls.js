import { Router } from 'express';
import { z } from 'zod';
import CallHistory from '../models/CallHistory.js';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createReminder } from '../services/reminders.js';
import { getCallDetails } from '../services/exotel.js';
import { httpError } from '../utils/httpError.js';
import { audit } from '../middleware/audit.js';

const router = Router();
router.use(requireAuth);

const scheduleSchema = z.object({
  title: z.string().trim().min(1).max(240),
  message: z.string().max(4000).optional(),
  scheduledAt: z.coerce.date(),
  recurrence: z.enum(['none', 'daily', 'weekly', 'monthly', 'custom']).optional(),
  recurrenceRule: z.string().max(200).optional(),
  taskId: z.string().regex(/^[a-f\d]{24}$/i).optional()
}).strict();

async function ownedCall(userId, callId) {
  const call = await CallHistory.findOne({ _id: callId, user: userId });
  if (!call) throw httpError(404, 'Call record not found.');
  return call;
}

router.get('/', asyncHandler(async (req, res) => {
  const calls = await CallHistory.find({ user: req.userId }).sort({ createdAt: -1 }).limit(100);
  res.json({ calls });
}));

router.post('/schedule', validate(scheduleSchema), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user.consent?.calls || !user.notificationSettings?.callsEnabled) {
    throw httpError(403, 'Enable phone-call consent and notifications in Settings before scheduling calls.');
  }
  const reminder = await createReminder(req.userId, {
    title: req.body.title,
    message: req.body.message,
    scheduledAt: req.body.scheduledAt,
    recurrence: req.body.recurrence || 'none',
    recurrenceRule: req.body.recurrenceRule,
    task: req.body.taskId,
    reminderType: 'phone'
  });
  await audit(req.userId, 'phone_call.scheduled', 'reminder', reminder._id);
  res.status(201).json({ reminder, note: 'Scheduled only. Exotel must confirm the call status.' });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ call: await ownedCall(req.userId, req.params.id) });
}));

router.post('/:id/refresh', asyncHandler(async (req, res) => {
  const call = await ownedCall(req.userId, req.params.id);
  if (!call.callSid) throw httpError(409, 'This call has no provider SID to refresh.');
  const details = await getCallDetails(call.callSid, call.provider);
  call.callStatus = details.callStatus;
  call.callDuration = details.duration || call.callDuration;
  call.recordingUrl = details.recordingUrl || call.recordingUrl;
  await call.save();
  res.json({ call });
}));

export default router;
