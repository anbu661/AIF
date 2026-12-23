import { db } from '../db/index.ts';
import { auditLogs, notifications } from '../db/schema.ts';

export async function logAudit(params: {
  actorUserId?: number | null;
  actorEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: params.actorUserId ?? null,
      actorEmail: params.actorEmail ?? 'system',
      action: params.action,
      entityType: params.entityType,
      entityId: String(params.entityId ?? ''),
      details: params.details ?? {},
    });
  } catch (error) {
    console.error('Failed to write audit log:', error);
  }
}

export async function createNotification(params: {
  userId?: number | null;
  targetRole?: string;
  title: string;
  message: string;
  category?: string;
  channel?: string;
}): Promise<void> {
  try {
    await db.insert(notifications).values({
      userId: params.userId ?? null,
      targetRole: params.targetRole ?? '',
      title: params.title,
      message: params.message,
      category: params.category ?? 'system',
      channel: params.channel ?? 'in_app',
      isRead: false,
      deliveryStatus: 'delivered',
    });
  } catch (error) {
    console.error('Failed to create notification:', error);
  }
}
