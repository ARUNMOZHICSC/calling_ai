import { Router } from 'express';
import { z } from 'zod';
import { rateLimit } from 'express-rate-limit';
import Conversation from '../models/Conversation.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { runJarvisAgent } from '../agents/jarvis.js';
import { aiStatus } from '../services/mistral.js';
import { emitToUser } from '../services/realtime.js';

const router = Router();
router.use(requireAuth);
const chatLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const chatSchema = z.object({
  message: z.string().trim().min(1).max(8000),
  sessionId: z.string().trim().min(1).max(120).optional()
}).strict();

router.get('/status', (req, res) => res.json({ ai: aiStatus() }));

router.post('/chat', chatLimiter, validate(chatSchema), asyncHandler(async (req, res) => {
  const sessionId = req.body.sessionId || `session-${req.userId}`;
  const result = await runJarvisAgent({ userId: req.userId, message: req.body.message, sessionId });
  emitToUser(req.userId, 'jarvis:agent-message', { sessionId });
  res.json(result);
}));

router.get('/conversations', asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50);
  res.json({ conversations });
}));

export default router;
