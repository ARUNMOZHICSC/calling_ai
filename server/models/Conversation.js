import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: String, required: true, index: true },
  userMessage: { type: String, required: true, maxlength: 8000 },
  assistantResponse: { type: String, required: true, maxlength: 12000 },
  toolCalls: [{ type: mongoose.Schema.Types.Mixed }]
}, { timestamps: true });

conversationSchema.index({ user: 1, sessionId: 1, createdAt: -1 });

export default mongoose.model('Conversation', conversationSchema);
