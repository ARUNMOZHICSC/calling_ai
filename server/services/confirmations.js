import PendingAction from '../models/PendingAction.js';
import { deleteTask, getOwnedTask } from './tasks.js';
import { audit } from '../middleware/audit.js';

const confirmationPattern = /^(yes|confirm|confirmed|yes,?\s+(confirm|delete)|i confirm|delete it)[.!]?$/i;
const cancellationPattern = /^(no|cancel|cancelled|never mind|do not delete|don't delete)[.!]?$/i;

export async function requestDeletion({ userId, sessionId, taskId }) {
  const task = await getOwnedTask(userId, taskId);
  await PendingAction.findOneAndUpdate(
    { user: userId, sessionId, action: 'delete_task' },
    { $set: { resourceId: String(task._id), expiresAt: new Date(Date.now() + 5 * 60 * 1000) } },
    { upsert: true, new: true }
  );
  return task;
}

export async function resolveDeletion({ userId, sessionId, message }) {
  const pending = await PendingAction.findOne({
    user: userId,
    sessionId,
    action: 'delete_task',
    expiresAt: { $gt: new Date() }
  });
  if (!pending) return null;
  const task = await getOwnedTask(userId, pending.resourceId);
  if (cancellationPattern.test(message.trim())) {
    await pending.deleteOne();
    return { handled: true, response: `Deletion of “${task.title}” was cancelled.` };
  }
  if (!confirmationPattern.test(message.trim())) {
    return { handled: true, response: `I still need your confirmation to delete “${task.title}”. Reply “yes” to confirm or “cancel” to keep it.` };
  }
  await deleteTask(userId, pending.resourceId, true);
  await pending.deleteOne();
  await audit(userId, 'task.deleted', 'task', pending.resourceId, { confirmation: 'user_confirmed' });
  return { handled: true, response: `“${task.title}” has been deleted.` };
}
