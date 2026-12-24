import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import User from '../models/User.js';
import { config, requireValue } from '../config/index.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { normalizeIndianPhone } from '../utils/phone.js';
import { httpError } from '../utils/httpError.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: true, legacyHeaders: false });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

const registerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  phoneNumber: z.string().min(10).max(20),
  password: z.string().min(8).max(128),
  preferredLanguage: z.enum(['en', 'ta']).optional(),
  timezone: z.string().max(80).optional(),
  consentCalls: z.boolean().optional()
}).strict();

const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1).max(128) }).strict();

function tokenFor(user) {
  const secret = requireValue(config.jwtSecret, 'JWT_SECRET is required. Add it to the server .env file.');
  return jwt.sign({ sub: String(user._id) }, secret, { expiresIn: config.jwtExpiresIn });
}

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const input = { ...req.body, email: req.body.email.toLowerCase(), phoneNumber: normalizeIndianPhone(req.body.phoneNumber) };
  const existing = await User.findOne({ $or: [{ email: input.email }, { phoneNumber: input.phoneNumber }] });
  if (existing) throw httpError(409, 'An account with this email or phone number already exists.');
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email,
    phoneNumber: input.phoneNumber,
    passwordHash,
    preferredLanguage: input.preferredLanguage,
    timezone: input.timezone,
    consent: { calls: input.consentCalls === true, updatedAt: new Date() }
  });
  res.status(201).json({ token: tokenFor(user), user: user.toSafeJSON() });
}));

router.post('/login', loginLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    throw httpError(401, 'Invalid email or password.');
  }
  res.json({ token: tokenFor(user), user: user.toSafeJSON() });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw httpError(404, 'User account not found.');
  res.json({ user: user.toSafeJSON() });
}));

export default router;
