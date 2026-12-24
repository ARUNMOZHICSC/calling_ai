import { Router } from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizeIndianPhone } from '../utils/phone.js';
import { minutesFromTime } from '../utils/time.js';
import { httpError } from '../utils/httpError.js';

const router = Router();
router.use(requireAuth);

const time = z.string().refine((value) => minutesFromTime(value) !== null, 'Use HH:MM format.');
const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  phoneNumber: z.string().min(10).max(20).optional(),
  preferredLanguage: z.enum(['en', 'ta']).optional(),
  timezone: z.string().max(80).optional(),
  voiceSettings: z.object({
    enabled: z.boolean().optional(),
    language: z.enum(['en-US', 'ta-IN']).optional(),
    interruption: z.boolean().optional()
  }).strict().optional(),
  notificationSettings: z.object({
    callsEnabled: z.boolean().optional(),
    quietHoursStart: time.optional(),
    quietHoursEnd: time.optional(),
    maxCallRetries: z.number().int().min(0).max(5).optional()
  }).strict().optional(),
  consent: z.object({
    calls: z.boolean().optional(),
    recordings: z.boolean().optional()
  }).strict().optional()
}).strict();

router.patch('/me', validate(updateSchema), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw httpError(404, 'User account not found.');
  const input = { ...req.body };
  if (input.phoneNumber) input.phoneNumber = normalizeIndianPhone(input.phoneNumber);
  for (const key of ['name', 'phoneNumber', 'preferredLanguage', 'timezone']) {
    if (input[key] !== undefined) user[key] = input[key];
  }
  for (const key of ['voiceSettings', 'notificationSettings']) {
    if (input[key]) user[key] = { ...user[key].toObject(), ...input[key] };
  }
  if (input.consent) {
    user.consent = { ...user.consent.toObject(), ...input.consent, updatedAt: new Date() };
  }
  await user.save();
  res.json({ user: user.toSafeJSON() });
}));

export default router;
