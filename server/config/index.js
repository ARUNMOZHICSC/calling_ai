import dotenv from 'dotenv';

dotenv.config();

const env = process.env;

export const config = {
  nodeEnv: env.NODE_ENV || 'development',
  port: Number(env.PORT || 5000),
  mongoUri: env.MONGODB_URI || '',
  jwtSecret: env.JWT_SECRET || '',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  clientUrl: env.CLIENT_URL || 'http://127.0.0.1:5173',
  publicBaseUrl: env.PUBLIC_BASE_URL || '',
  timezone: env.TIMEZONE || 'Asia/Kolkata',
  mistral: {
    apiKey: env.MISTRAL_API_KEY || '',
    model: env.MISTRAL_MODEL || 'mistral-small-latest',
    baseUrl: (env.MISTRAL_BASE_URL || 'https://api.mistral.ai/openai/v1').replace(/\/$/, '')
  },
  exotel: {
    apiKey: env.EXOTEL_API_KEY || '',
    apiToken: env.EXOTEL_API_TOKEN || '',
    sid: env.EXOTEL_SID || '',
    callerId: env.EXOTEL_CALLER_ID || '',
    baseUrl: (env.EXOTEL_BASE_URL || 'https://api.in.exotel.com').replace(/\/$/, ''),
    legsBaseUrl: (env.EXOTEL_LEGS_BASE_URL || 'https://cpaas-api.in.exotel.com').replace(/\/$/, ''),
    voiceMode: env.EXOTEL_VOICE_MODE || 'legs',
    webhookSecret: env.EXOTEL_WEBHOOK_SECRET || ''
  },
  maxCallRetries: Number(env.MAX_CALL_RETRIES ?? 2),
  reminderPollIntervalMs: Number(env.REMINDER_POLL_INTERVAL_MS || 60000)
};

export const isProduction = config.nodeEnv === 'production';

export function requireValue(value, message, status = 503) {
  if (!value) {
    const error = new Error(message);
    error.status = status;
    throw error;
  }
  return value;
}

export function mistralConfigured() {
  return Boolean(config.mistral.apiKey);
}

export function exotelConfigured() {
  return Boolean(
    config.exotel.apiKey &&
    config.exotel.apiToken &&
    config.exotel.sid &&
    config.exotel.callerId &&
    config.exotel.webhookSecret &&
    config.publicBaseUrl
  );
}
