import { Router } from 'express';
import { z } from 'zod';
import StudyProgress from '../models/StudyProgress.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { teachTopic, createQuiz, evaluateAnswer, generateStudyPlan } from '../services/study.js';
import User from '../models/User.js';

const router = Router();
router.use(requireAuth);

const subjectTopic = {
  subject: z.string().trim().min(1).max(120),
  topic: z.string().trim().min(1).max(240)
};

router.get('/progress', asyncHandler(async (req, res) => {
  const progress = await StudyProgress.find({ user: req.userId }).sort({ lastStudiedAt: -1 }).limit(200);
  res.json({ progress });
}));

router.post('/teach', validate(z.object({ ...subjectTopic }).strict()), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  const result = await teachTopic({ userId: req.userId, ...req.body, language: user.preferredLanguage });
  res.json(result);
}));

router.post('/quiz', validate(z.object({
  ...subjectTopic,
  count: z.number().int().min(1).max(10).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional()
}).strict()), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  res.json(await createQuiz({ userId: req.userId, ...req.body, language: user.preferredLanguage }));
}));

router.post('/evaluate', validate(z.object({
  ...subjectTopic,
  question: z.string().trim().min(1).max(4000),
  answer: z.string().trim().min(1).max(8000),
  expectedAnswer: z.string().max(4000).optional()
}).strict()), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  res.json(await evaluateAnswer({ userId: req.userId, ...req.body, language: user.preferredLanguage }));
}));

router.post('/plan', validate(z.object({
  subject: subjectTopic.subject,
  days: z.number().int().min(1).max(30).optional()
}).strict()), asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  res.json(await generateStudyPlan({ userId: req.userId, ...req.body, language: user.preferredLanguage }));
}));

export default router;
