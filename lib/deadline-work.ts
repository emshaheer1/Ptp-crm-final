import { DeadlineWorkStatus, Prisma } from "@prisma/client";
import {
  canNotifyDeadline,
  deadlineSourceKeyFromNotification,
  type DeadlineNotificationSource,
  type DeadlineWorkStatusLabel,
  workStatusLabel,
} from "@/lib/deadline-work-shared";
import { parseFlexibleDate } from "@/lib/due-dates";
import { prisma } from "@/lib/prisma";

export * from "@/lib/deadline-work-shared";

export async function workStatusBySourceKeys(keys: string[]) {
  const map = new Map<string, DeadlineWorkStatusLabel>();
  if (keys.length === 0) return map;
  const rows = await prisma.deadlineWorkItem.findMany({
    where: { sourceKey: { in: keys } },
    select: { sourceKey: true, status: true },
  });
  for (const row of rows) {
    map.set(row.sourceKey, workStatusLabel(row.status));
  }
  return map;
}

function parseSourceKey(sourceKey: string) {
  const sep = sourceKey.indexOf(":");
  if (sep <= 0) return null;
  return {
    kind: sourceKey.slice(0, sep),
    id: sourceKey.slice(sep + 1),
  };
}

/** Prisma filter matching all notifications for a deadline source key. */
export function notificationWhereForSourceKey(
  sourceKey: string,
): Prisma.NotificationWhereInput | null {
  const parsed = parseSourceKey(sourceKey);
  if (!parsed) return null;
  const { kind, id } = parsed;

  switch (kind) {
    case "bookkeeping-record":
    case "annual-report":
    case "budget":
    case "marketing-budget":
    case "payroll-tax":
    case "payroll-tax-withdrawal":
      return { documentLabel: sourceKey };
    case "bookkeeping-entry":
      return { bookkeepingEntryId: id };
    case "sales-tax":
      return { salesTaxRecordId: id };
    case "payroll":
      return { payrollRecordId: id };
    case "tax-deadline":
      return { taxDeadlineId: id };
    case "task":
      return { taskId: id, type: "TASK_DUE" };
    default:
      return { documentLabel: sourceKey };
  }
}

/** Hide every notification for this source (used when marked Completed). */
export async function clearNotificationsForSourceKey(sourceKey: string) {
  const where = notificationWhereForSourceKey(sourceKey);
  if (!where) return 0;
  const result = await prisma.notification.updateMany({
    where: { ...where, cleared: false },
    data: { cleared: true, read: true },
  });
  return result.count;
}

/** Soft-clear notifications tied to a deleted client. */
export async function clearNotificationsForClient(clientId: string) {
  const result = await prisma.notification.updateMany({
    where: { notifyClientId: clientId, cleared: false },
    data: { cleared: true, read: true },
  });
  return result.count;
}

export async function completedDeadlineSourceKeys(keys?: string[]) {
  const rows = await prisma.deadlineWorkItem.findMany({
    where: {
      status: DeadlineWorkStatus.COMPLETED,
      ...(keys && keys.length > 0 ? { sourceKey: { in: keys } } : {}),
    },
    select: { sourceKey: true },
  });
  return new Set(rows.map((row) => row.sourceKey));
}

async function loadSourceEligibility(sourceKeys: string[]) {
  const eligible = new Set<string>();
  const groups = new Map<string, string[]>();
  for (const key of sourceKeys) {
    const parsed = parseSourceKey(key);
    if (!parsed) continue;
    const list = groups.get(parsed.kind) ?? [];
    list.push(parsed.id);
    groups.set(parsed.kind, list);
  }

  function mark(
    keys: {
      id: string;
      createdAt: Date;
      dueDate: Date | null;
      clientId?: string | null;
    }[],
    kind: string,
    requireClient = false,
  ) {
    for (const row of keys) {
      if (requireClient && !row.clientId) continue;
      if (row.dueDate && canNotifyDeadline(row.createdAt, row.dueDate)) {
        eligible.add(`${kind}:${row.id}`);
      }
    }
  }

  const [
    bookkeepingRecords,
    bookkeepingEntries,
    salesTaxRecords,
    payrollRecords,
    payrollTaxRecords,
    taxDeadlines,
    tasks,
    annualReports,
    budgets,
    marketingBudgets,
  ] = await Promise.all([
    groups.has("bookkeeping-record")
      ? prisma.bookkeepingRecord.findMany({
          where: { id: { in: groups.get("bookkeeping-record") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("bookkeeping-entry")
      ? prisma.bookkeepingEntry.findMany({
          where: { id: { in: groups.get("bookkeeping-entry") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("sales-tax")
      ? prisma.salesTaxRecord.findMany({
          where: { id: { in: groups.get("sales-tax") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("payroll")
      ? prisma.payrollRecord.findMany({
          where: { id: { in: groups.get("payroll") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("payroll-tax") || groups.has("payroll-tax-withdrawal")
      ? prisma.payrollTaxRecord.findMany({
          where: {
            id: {
              in: [
                ...(groups.get("payroll-tax") ?? []),
                ...(groups.get("payroll-tax-withdrawal") ?? []),
              ],
            },
          },
          select: {
            id: true,
            createdAt: true,
            dueDate: true,
            taxWithdrawalDate: true,
            clientId: true,
          },
        })
      : [],
    groups.has("tax-deadline")
      ? prisma.taxDeadline.findMany({
          where: { id: { in: groups.get("tax-deadline") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("task")
      ? prisma.task.findMany({
          where: { id: { in: groups.get("task") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("annual-report")
      ? prisma.annualReportTrackerRecord.findMany({
          where: { id: { in: groups.get("annual-report") } },
          select: { id: true, createdAt: true, dueDate: true, clientId: true },
        })
      : [],
    groups.has("budget")
      ? prisma.budgetSubscription.findMany({
          where: { id: { in: groups.get("budget") } },
          select: { id: true, createdAt: true, renewalDate: true },
        })
      : [],
    groups.has("marketing-budget")
      ? prisma.marketingBudget.findMany({
          where: { id: { in: groups.get("marketing-budget") } },
          select: { id: true, createdAt: true, renewalDate: true },
        })
      : [],
  ]);

  mark(bookkeepingRecords, "bookkeeping-record", true);
  mark(bookkeepingEntries, "bookkeeping-entry", true);
  mark(salesTaxRecords, "sales-tax", true);
  mark(payrollRecords, "payroll", true);
  mark(
    payrollTaxRecords.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      dueDate: row.dueDate,
      clientId: row.clientId,
    })),
    "payroll-tax",
    true,
  );
  for (const row of payrollTaxRecords) {
    if (
      row.clientId &&
      row.taxWithdrawalDate &&
      canNotifyDeadline(row.createdAt, row.taxWithdrawalDate)
    ) {
      eligible.add(`payroll-tax-withdrawal:${row.id}`);
    }
  }
  mark(taxDeadlines, "tax-deadline", true);
  mark(tasks, "task", false);
  mark(
    annualReports.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      dueDate: parseFlexibleDate(row.dueDate),
      clientId: row.clientId,
    })),
    "annual-report",
    false,
  );
  mark(
    budgets.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      dueDate: row.renewalDate,
    })),
    "budget",
  );
  mark(
    marketingBudgets.map((row) => ({
      id: row.id,
      createdAt: row.createdAt,
      dueDate: row.renewalDate,
    })),
    "marketing-budget",
  );

  return eligible;
}

export async function keepEligibleDeadlineNotifications<
  T extends DeadlineNotificationSource & {
    id: string;
    type: string;
    notifyClientId?: string | null;
  },
>(notifications: T[]) {
  const withKeys = notifications.map((notification) => ({
    notification,
    sourceKey: deadlineSourceKeyFromNotification(notification),
  }));
  const keys = [
    ...new Set(
      withKeys
        .map((row) => row.sourceKey)
        .filter((key): key is string => Boolean(key)),
    ),
  ];
  const clientIds = [
    ...new Set(
      notifications
        .map((notification) => notification.notifyClientId)
        .filter((id): id is string => Boolean(id)),
    ),
  ];

  const [eligibleKeys, completedKeys, existingClients] = await Promise.all([
    loadSourceEligibility(keys),
    completedDeadlineSourceKeys(keys),
    clientIds.length > 0
      ? prisma.client.findMany({
          where: { id: { in: clientIds } },
          select: { id: true },
        })
      : Promise.resolve([] as { id: string }[]),
  ]);
  const existingClientIds = new Set(existingClients.map((client) => client.id));

  return withKeys.filter(({ notification, sourceKey }) => {
    if (notification.type === "PTO_DENIED") return true;
    if (!sourceKey) return false;
    if (completedKeys.has(sourceKey)) return false;
    if (
      notification.notifyClientId &&
      !existingClientIds.has(notification.notifyClientId)
    ) {
      return false;
    }
    return eligibleKeys.has(sourceKey);
  });
}

export { DeadlineWorkStatus };
