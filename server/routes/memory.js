import { Router } from 'express';
import { z } from 'zod';
import UserMemory from '../models/UserMemory.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { audit } from '../middleware/audit.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  const memories = await UserMemory.find({ user: req.userId }).sort({ createdAt: -1 }).limit(200);
  res.json({ memories });
}));

router.post('/', validate(z.object({
  memoryType: z.string().trim().min(1).max(80),
  title: z.string().trim().max(240).optional(),
  memoryContent: z.union([z.string(), z.number(), z.boolean(), z.array(z.unknown()), z.record(z.string(), z.unknown())])
}).strict()), asyncHandler(async (req, res) => {
  const memory = await UserMemory.create({ ...req.body, user: req.userId });
  res.status(201).json({ memory });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  if (req.query.confirm !== 'true') throw httpError(409, 'Confirmation is required before deleting memory.');
  const memory = await UserMemory.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!memory) throw httpError(404, 'Memory not found.');
  await audit(req.userId, 'memory.deleted', 'memory', memory._id);
  res.json({ deleted: true, memoryId: memory._id });
}));

export default router;
