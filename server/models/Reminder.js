import mongoose from 'mongoose';

const reminderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
  title: { type: String, required: true, trim: true, maxlength: 240 },
  message: { type: String, trim: true, maxlength: 4000, default: '' },
  scheduledAt: { type: Date, required: true, index: true },
  recurrence: { type: String, enum: ['none', 'daily', 'weekly', 'monthly', 'custom'], default: 'none' },
  recurrenceRule: { type: String, trim: true, maxlength: 200, default: '' },
  reminderType: { type: String, enum: ['in_app', 'phone'], default: 'in_app' },
  status: { type: String, enum: ['pending', 'processing', 'sent', 'cancelled', 'failed'], default: 'pending', index: true },
  attemptCount: { type: Number, default: 0 },
  lastAttemptAt: Date,
  nextAttemptAt: Date,
  lastError: { type: String, maxlength: 1000, default: '' },
  dedupeKey: { type: String, required: true }
}, { timestamps: true });

reminderSchema.index({ user: 1, dedupeKey: 1 }, { unique: true });
reminderSchema.index({ status: 1, scheduledAt: 1, nextAttemptAt: 1 });

export default mongoose.model('Reminder', reminderSchema);
