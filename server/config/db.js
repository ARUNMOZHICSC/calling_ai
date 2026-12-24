import mongoose from 'mongoose';
import { config, requireValue } from './index.js';

export async function connectDatabase() {
  const uri = requireValue(config.mongoUri, 'MONGODB_URI is required. Add it to the server .env file.');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  return mongoose.connection;
}
