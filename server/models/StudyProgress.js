import mongoose from 'mongoose';

const studyProgressSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: String, required: true, trim: true },
  topic: { type: String, required: true, trim: true },
  completedLessons: [{ type: String, trim: true }],
  studyDuration: { type: Number, default: 0, min: 0 },
  performance: { type: Number, default: 0, min: 0, max: 100 },
  weakTopics: [{ type: String, trim: true }],
  lastStudiedAt: Date
}, { timestamps: true });

studyProgressSchema.index({ user: 1, subject: 1, topic: 1 }, { unique: true });

export default mongoose.model('StudyProgress', studyProgressSchema);
