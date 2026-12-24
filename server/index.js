import http from 'node:http';
import mongoose from 'mongoose';
import app from './app.js';
import { config } from './config/index.js';
import { connectDatabase } from './config/db.js';
import { initializeRealtime } from './services/realtime.js';
import { startScheduler, stopScheduler } from './schedulers/reminders.js';

const server = http.createServer(app);

async function main() {
  await connectDatabase();
  initializeRealtime(server);
  startScheduler();
  const host = process.env.HOST || (config.nodeEnv === 'production' ? '0.0.0.0' : '127.0.0.1');
  server.listen(config.port, host, () => {
    console.log(`JARVIS server listening on ${host}:${config.port}`);
  });
}

async function shutdown() {
  stopScheduler();
  server.close();
  await mongoose.disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
main().catch((error) => {
  console.error('JARVIS server failed to start', error);
  process.exit(1);
});
