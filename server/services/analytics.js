import Task from '../models/Task.js';
import StudyProgress from '../models/StudyProgress.js';
import InterviewSession from '../models/InterviewSession.js';
import CallHistory from '../models/CallHistory.js';
import UserMemory from '../models/UserMemory.js';
import { generateText } from './mistral.js';

function dateKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function lastDays(count) {
  const days = [];
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - index);
    days.push(date);
  }
  return days;
}

export async function getOverview(userId, period = 'week') {
  const days = period === 'month' ? 30 : 7;
  const since = lastDays(days)[0];
  const [tasks, progress, interviews, calls] = await Promise.all([
    Task.find({ user: userId }).lean(),
    StudyProgress.find({ user: userId, lastStudiedAt: { $gte: since } }).lean(),
    InterviewSession.find({ user: userId, createdAt: { $gte: since } }).lean(),
    CallHistory.find({ user: userId, createdAt: { $gte: since } }).lean()
  ]);
  const now = new Date();
  const completed = tasks.filter((task) => task.status === 'completed');
  const pending = tasks.filter((task) => task.status !== 'completed');
  const missed = pending.filter((task) => task.dueDate && new Date(task.dueDate) < now);
  const studyMinutes = progress.reduce((sum, item) => sum + (item.studyDuration || 0), 0);
  const chartDays = lastDays(days);
  const productivity = chartDays.map((day) => {
    const key = dateKey(day);
    const dayTasks = tasks.filter((task) => task.dueDate && dateKey(task.dueDate) === key);
    const completedTasks = dayTasks.filter((task) => task.status === 'completed').length;
    const dayProgress = progress.filter((item) => item.lastStudiedAt && dateKey(item.lastStudiedAt) === key);
    return {
      date: key,
      completed: completedTasks,
      total: dayTasks.length,
      studyMinutes: dayProgress.reduce((sum, item) => sum + (item.studyDuration || 0), 0)
    };
  });
  return {
    period,
    totalTasks: tasks.length,
    completedTasks: completed.length,
    pendingTasks: pending.length,
    missedTasks: missed.length,
    studyHours: Number((studyMinutes / 60).toFixed(2)),
    codingPractice: tasks.filter((task) => task.category === 'coding' && task.status === 'completed').length,
    interviewPractice: interviews.length,
    completedInterviews: interviews.filter((item) => item.status === 'completed').length,
    averageInterviewScore: interviews.length
      ? Math.round(interviews.reduce((sum, item) => sum + (item.score || 0), 0) / interviews.length)
      : 0,
    calls: {
      total: calls.length,
      completed: calls.filter((call) => call.callStatus === 'completed').length,
      failed: calls.filter((call) => ['failed', 'busy', 'no-answer'].includes(call.callStatus)).length
    },
    productivity
  };
}

export async function generateDailyReport(userId, language = 'en') {
  const overview = await getOverview(userId, 'week');
  const summary = await generateText({
    system: 'You write a concise, encouraging daily productivity report for a personal assistant. Mention completed work, study time, pending priorities, and one realistic next step.',
    prompt: `Production metrics: ${JSON.stringify(overview)}`,
    language
  });
  const memory = await UserMemory.create({
    user: userId,
    memoryType: 'daily_report',
    title: `Daily report ${new Date().toISOString().slice(0, 10)}`,
    memoryContent: { overview, summary }
  });
  return { reportId: memory._id, summary, overview };
}
