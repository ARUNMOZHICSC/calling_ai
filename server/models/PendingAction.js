import mongoose from 'mongoose';

const pendingActionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: String, required: true },
  action: { type: String, enum: ['delete_task'], required: true },
  resourceId: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }
}, { timestamps: true });

pendingActionSchema.index({ user: 1, sessionId: 1, action: 1 }, { unique: true });

export default mongoose.model('PendingAction', pendingActionSchema);
