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
  server.listen(config.port, '127.0.0.1', () => {
    console.log(`JARVIS server listening on http://127.0.0.1:${config.port}`);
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
