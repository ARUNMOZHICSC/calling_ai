import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 240 },
  description: { type: String, trim: true, maxlength: 4000, default: '' },
  category: {
    type: String,
    enum: ['coding', 'study', 'college', 'interview', 'personal', 'projects', 'other'],
    default: 'other'
  },
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  status: { type: String, enum: ['pending', 'in_progress', 'completed'], default: 'pending', index: true },
  dueDate: Date,
  recurringRule: { type: String, enum: ['none', 'daily', 'weekly', 'monthly'], default: 'none' },
  dedupeKey: { type: String, required: true },
  completedAt: Date
}, { timestamps: true });

taskSchema.index({ user: 1, dedupeKey: 1 }, { unique: true });
taskSchema.index({ user: 1, status: 1, dueDate: 1 });

export default mongoose.model('Task', taskSchema);
