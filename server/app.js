import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';
import { config, mistralConfigured, exotelConfigured } from './config/index.js';
import authRoutes from './routes/auth.js';
import taskRoutes from './routes/tasks.js';
import reminderRoutes from './routes/reminders.js';
import agentRoutes from './routes/agent.js';
import callRoutes from './routes/calls.js';
import studyRoutes from './routes/study.js';
import interviewRoutes from './routes/interviews.js';
import analyticsRoutes from './routes/analytics.js';
import memoryRoutes from './routes/memory.js';
import userRoutes from './routes/users.js';
import exotelWebhooks from './webhooks/exotel.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: [config.clientUrl, 'https://localhost', 'http://localhost'], credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false, limit: '1mb' }));
app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/webhooks')
}));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    aiConfigured: mistralConfigured(),
    exotelConfigured: exotelConfigured(),
    timezone: config.timezone,
    timestamp: new Date().toISOString()
  });
});
app.use('/api/webhooks', exotelWebhooks);
app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/calls', callRoutes);
app.use('/api/study', studyRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/memory', memoryRoutes);
app.use('/api/users', userRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
