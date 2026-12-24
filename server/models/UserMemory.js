import mongoose from 'mongoose';

const userMemorySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  memoryType: { type: String, required: true, trim: true },
  memoryContent: { type: mongoose.Schema.Types.Mixed, required: true },
  title: { type: String, trim: true, maxlength: 240, default: '' }
}, { timestamps: true });

userMemorySchema.index({ user: 1, createdAt: -1 });

export default mongoose.model('UserMemory', userMemorySchema);
