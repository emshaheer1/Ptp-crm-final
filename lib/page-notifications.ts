import {
  keepEligibleDeadlineNotifications,
  workStatusBySourceKeys,
} from "@/lib/deadline-work";
import { DEADLINE_NOTIFICATION_TYPES } from "@/lib/notification-routes";
import { prisma } from "@/lib/prisma";

function dedupeDeadlineNotifications<
  T extends {
    sourceKey: string | null;
    notification: { createdAt: Date; read: boolean };
  },
>(rows: T[]): T[] {
  const best = new Map<string, T>();
  const rest: T[] = [];

  for (const row of rows) {
    if (!row.sourceKey) {
      rest.push(row);
      continue;
    }
    const prev = best.get(row.sourceKey);
    if (!prev) {
      best.set(row.sourceKey, row);
      continue;
    }
    const preferUnread = Number(prev.notification.read) - Number(row.notification.read);
    if (preferUnread > 0) {
      best.set(row.sourceKey, row);
      continue;
    }
    if (
      preferUnread === 0 &&
      row.notification.createdAt < prev.notification.createdAt
    ) {
      best.set(row.sourceKey, row);
    }
  }

  return [...rest, ...best.values()].sort(
    (a, b) => b.notification.createdAt.getTime() - a.notification.createdAt.getTime(),
  );
}

export function pageNotificationWhere(userId: string) {
  return {
    userId,
    cleared: false,
    type: { in: DEADLINE_NOTIFICATION_TYPES },
  };
}

const notificationSelect = {
  id: true,
  type: true,
  title: true,
  message: true,
  read: true,
  createdAt: true,
  pagePath: true,
  notifyClientId: true,
  documentLabel: true,
  fieldLabel: true,
  taxDeadlineId: true,
  bookkeepingEntryId: true,
  salesTaxRecordId: true,
  payrollRecordId: true,
  payrollTaxRecordId: true,
  taskId: true,
  taxDeadline: { select: { clientId: true } },
  bookkeepingEntry: { select: { clientId: true } },
  salesTaxRecord: { select: { clientId: true } },
  payrollRecord: { select: { clientId: true } },
  payrollTaxRecord: { select: { clientId: true } },
} as const;

export async function listPageNotifications(userId: string) {
  const rows = await prisma.notification.findMany({
    where: pageNotificationWhere(userId),
    orderBy: { createdAt: "desc" },
    select: notificationSelect,
  });

  const visible = dedupeDeadlineNotifications(
    await keepEligibleDeadlineNotifications(rows),
  );
  const work = await workStatusBySourceKeys(
    visible
      .map((row) => row.sourceKey)
      .filter((key): key is string => Boolean(key)),
  );

  return visible.map(({ notification, sourceKey }) => ({
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    read: notification.read,
    createdAt: notification.createdAt,
    pagePath: notification.pagePath,
    notifyClientId: notification.notifyClientId,
    taxDeadline: notification.taxDeadline,
    bookkeepingEntry: notification.bookkeepingEntry,
    salesTaxRecord: notification.salesTaxRecord,
    payrollRecord: notification.payrollRecord,
    payrollTaxRecord: notification.payrollTaxRecord,
    sourceKey,
    fieldLabel: notification.fieldLabel,
    workStatus: sourceKey ? (work.get(sourceKey) ?? "Pending") : null,
  }));
}

export async function countUnreadPageNotifications(userId: string) {
  const notifications = await listPageNotifications(userId);
  return notifications.filter((notification) => !notification.read).length;
}
