import mongoose from 'mongoose';

const interviewSessionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: String, required: true, trim: true },
  questions: [{
    question: { type: String, required: true },
    options: [{ type: String }],
    correctAnswer: { type: Number, min: 0 },
    explanation: { type: String, default: '' }
  }],
  answers: [{
    questionIndex: { type: Number, required: true },
    answer: { type: String, required: true },
    score: { type: Number, default: 0 },
    feedback: { type: String, default: '' }
  }],
  status: { type: String, enum: ['in_progress', 'completed'], default: 'in_progress' },
  score: { type: Number, default: 0, min: 0, max: 100 }
}, { timestamps: true });

interviewSessionSchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('InterviewSession', interviewSessionSchema);
