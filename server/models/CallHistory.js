import mongoose from 'mongoose';

const callHistorySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  phoneNumber: { type: String, required: true },
  reminder: { type: mongoose.Schema.Types.ObjectId, ref: 'Reminder' },
  callSid: { type: String, unique: true, sparse: true },
  provider: { type: String, enum: ['v1', 'legs'], default: 'legs' },
  callStatus: {
    type: String,
    enum: ['initiated', 'ringing', 'in-progress', 'completed', 'failed', 'busy', 'no-answer', 'cancelled'],
    default: 'initiated',
    index: true
  },
  callDuration: { type: Number, default: 0 },
  transcript: [{ type: String, maxlength: 4000 }],
  aiMessage: { type: String, maxlength: 4000, default: '' },
  providerError: { type: String, maxlength: 1000, default: '' },
  recordingUrl: { type: String, default: '' }
}, { timestamps: true });

callHistorySchema.index({ user: 1, createdAt: -1 });
callHistorySchema.index({ callSid: 1, callStatus: 1, createdAt: 1 });

export default mongoose.model('CallHistory', callHistorySchema);
