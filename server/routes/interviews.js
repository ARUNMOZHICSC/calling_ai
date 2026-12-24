import { Router } from 'express';
import { z } from 'zod';
import InterviewSession from '../models/InterviewSession.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { startInterview, answerInterview, getOwnedInterview } from '../services/interviews.js';
import User from '../models/User.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const interviews = await InterviewSession.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50);
  res.json({ interviews });
}));

router.post('/', validate(z.object({
  subject: z.string().trim().min(1).max(120),
  count: z.number().int().min(1).max(10).optional()
}).strict()), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  const interview = await startInterview({ userId: req.userId, ...req.body, language: user.preferredLanguage });
  res.status(201).json({ interview });
}));

router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ interview: await getOwnedInterview(req.userId, req.params.id) });
}));

router.post('/:id/answer', validate(z.object({
  questionIndex: z.number().int().min(0),
  answer: z.string().trim().min(1).max(8000)
}).strict()), asyncHandler(async (req, res) => {
  res.json(await answerInterview({ userId: req.userId, interviewId: req.params.id, ...req.body }));
}));

export default router;
