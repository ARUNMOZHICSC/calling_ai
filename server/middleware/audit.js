import AuditLog from '../models/AuditLog.js';

export async function audit(userId, action, resource, resourceId, metadata = {}) {
  try {
    await AuditLog.create({ user: userId, action, resource, resourceId, metadata });
  } catch (error) {
    console.error('Audit log failed', error.message);
  }
}
