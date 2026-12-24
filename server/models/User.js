import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phoneNumber: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true, select: false },
  preferredLanguage: { type: String, enum: ['en', 'ta'], default: 'en' },
  timezone: { type: String, default: 'Asia/Kolkata' },
  voiceSettings: {
    enabled: { type: Boolean, default: true },
    language: { type: String, enum: ['en-US', 'ta-IN'], default: 'en-US' },
    interruption: { type: Boolean, default: true }
  },
  notificationSettings: {
    callsEnabled: { type: Boolean, default: true },
    quietHoursStart: { type: String, default: '22:00' },
    quietHoursEnd: { type: String, default: '06:00' },
    maxCallRetries: { type: Number, min: 0, max: 5, default: 2 }
  },
  consent: {
    calls: { type: Boolean, default: false },
    recordings: { type: Boolean, default: false },
    updatedAt: Date
  }
}, { timestamps: true });

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    phoneNumber: this.phoneNumber,
    preferredLanguage: this.preferredLanguage,
    timezone: this.timezone,
    voiceSettings: this.voiceSettings,
    notificationSettings: this.notificationSettings,
    consent: this.consent
  };
};

export default mongoose.model('User', userSchema);
