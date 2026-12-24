import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getOverview, generateDailyReport } from '../services/analytics.js';
import User from '../models/User.js';

const router = Router();
router.use(requireAuth);

router.get('/overview', asyncHandler(async (req, res) => {
  res.json({ overview: await getOverview(req.userId, req.query.period === 'month' ? 'month' : 'week') });
}));

router.post('/daily-report', asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId);
  res.json(await generateDailyReport(req.userId, user.preferredLanguage));
}));

export default router;
