import { prisma } from "@/lib/prisma";
import { salesTaxScheduleLabel } from "@/lib/sales-tax";
import {
  canNotifyDeadline,
  deadlineSourceKeyFromNotification,
} from "@/lib/deadline-work-shared";
import { completedDeadlineSourceKeys } from "@/lib/deadline-work";
import {
  daysUntilDue,
  deadlineNotificationStage,
  formatDueDateLabel,
  parseFlexibleDate,
  type DeadlineNotificationStage,
} from "@/lib/due-dates";
import {
  BookkeepingRecordStatus,
  BudgetSubscriptionStatus,
  FilingStatus,
  NotificationType,
  PayrollStatus,
  Prisma,
  Role,
  TaskStatus,
  TaxDeadlineStatus,
} from "@prisma/client";

const SYNC_INTERVAL_MS = 5 * 60 * 1000;

const globalForSync = globalThis as unknown as {
  lastDeadlineSync?: number;
  deadlineSyncInflight?: Promise<void>;
};

/** Throttled, non-blocking entry point — safe to fire-and-forget from API routes. */
export async function maybeSyncDeadlineNotifications() {
  const now = Date.now();
  const last = globalForSync.lastDeadlineSync ?? 0;
  if (now - last < SYNC_INTERVAL_MS) return;
  if (globalForSync.deadlineSyncInflight) return globalForSync.deadlineSyncInflight;

  globalForSync.lastDeadlineSync = now;
  const run = (async () => {
    try {
      await syncDeadlineNotifications();
    } catch (error) {
      console.error("Failed to sync deadline notifications:", error);
    } finally {
      globalForSync.deadlineSyncInflight = undefined;
    }
  })();
  globalForSync.deadlineSyncInflight = run;
  return run;
}

/** Run immediately after a due date is created or changed. */
export function scheduleDeadlineSync() {
  void syncDeadlineNotifications().catch((error) => {
    console.error("Failed to sync deadline notifications:", error);
  });
}

async function getDeadlineRecipients() {
  return prisma.user.findMany({
    where: { role: { in: [Role.ADMIN, Role.MANAGER, Role.EMPLOYEE] } },
    select: { id: true },
  });
}

async function getAdminRecipients() {
  return prisma.user.findMany({
    where: { role: Role.ADMIN },
    select: { id: true },
  });
}

type DeadlineNotificationRef = {
  type: NotificationType;
  taxDeadlineId?: string;
  bookkeepingEntryId?: string;
  salesTaxRecordId?: string;
  payrollRecordId?: string;
  payrollTaxRecordId?: string;
  taskId?: string;
  documentLabel?: string;
  fieldLabel?: DeadlineNotificationStage;
  notifyClientId?: string;
  pagePath?: string;
  clientName?: string;
  title: string;
  message: string;
};

function dueTitle(kind: string, dueDate: Date) {
  const days = daysUntilDue(dueDate);
  if (days < 0) return `${kind} overdue`;
  if (days === 0) return `${kind} due today`;
  if (days === 1) return "1 day left";
  if (days <= 3) return `${kind} due soon`;
  return `${kind} coming up`;
}

function entityKey(ref: DeadlineNotificationRef) {
  return (
    deadlineSourceKeyFromNotification(ref) ??
    [
      ref.type,
      ref.taxDeadlineId ?? "",
      ref.bookkeepingEntryId ?? "",
      ref.salesTaxRecordId ?? "",
      ref.payrollRecordId ?? "",
      ref.payrollTaxRecordId ?? "",
      ref.taskId ?? "",
      ref.documentLabel ?? "",
    ].join("|")
  );
}

function stagedDeadline(
  dueDate: Date,
  kind: string,
  rest: Omit<DeadlineNotificationRef, "title" | "fieldLabel">,
): DeadlineNotificationRef | null {
  const stage = deadlineNotificationStage(dueDate);
  if (!stage) return null;
  return {
    ...rest,
    fieldLabel: stage,
    title: dueTitle(kind, dueDate),
  };
}

function pushStaged(
  pending: DeadlineNotificationRef[],
  dueDate: Date,
  kind: string,
  rest: Omit<DeadlineNotificationRef, "title" | "fieldLabel">,
) {
  const item = stagedDeadline(dueDate, kind, rest);
  if (item) pending.push(item);
}

function pushEligible(
  pending: DeadlineNotificationRef[],
  dueDate: Date,
  createdAt: Date,
  kind: string,
  rest: Omit<DeadlineNotificationRef, "title" | "fieldLabel">,
) {
  if (!canNotifyDeadline(createdAt, dueDate)) return;
  pushStaged(pending, dueDate, kind, rest);
}

async function notifyAdminsBatch(
  recipients: { id: string }[],
  pending: DeadlineNotificationRef[],
) {
  if (recipients.length === 0 || pending.length === 0) return;

  const orFilters: Prisma.NotificationWhereInput[] = pending.flatMap((p) => {
    const key = entityKey(p);
    const parts: Prisma.NotificationWhereInput[] = [
      { type: p.type, documentLabel: key },
    ];
    if (p.taxDeadlineId) parts.push({ type: p.type, taxDeadlineId: p.taxDeadlineId });
    if (p.bookkeepingEntryId) {
      parts.push({ type: p.type, bookkeepingEntryId: p.bookkeepingEntryId });
    }
    if (p.salesTaxRecordId) parts.push({ type: p.type, salesTaxRecordId: p.salesTaxRecordId });
    if (p.payrollRecordId) parts.push({ type: p.type, payrollRecordId: p.payrollRecordId });
    if (p.payrollTaxRecordId) {
      parts.push({ type: p.type, payrollTaxRecordId: p.payrollTaxRecordId });
    }
    if (p.taskId) parts.push({ type: p.type, taskId: p.taskId });
    if (p.documentLabel && p.documentLabel !== key) {
      parts.push({ type: p.type, documentLabel: p.documentLabel });
    }
    return parts;
  });

  const existing = await prisma.notification.findMany({
    where: {
      userId: { in: recipients.map((r) => r.id) },
      OR: orFilters,
    },
    select: {
      id: true,
      userId: true,
      type: true,
      title: true,
      message: true,
      cleared: true,
      taxDeadlineId: true,
      bookkeepingEntryId: true,
      salesTaxRecordId: true,
      payrollRecordId: true,
      payrollTaxRecordId: true,
      taskId: true,
      documentLabel: true,
      fieldLabel: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const grouped = new Map<string, typeof existing>();
  for (const row of existing) {
    const ref: DeadlineNotificationRef = {
      type: row.type,
      title: "",
      message: "",
      taxDeadlineId: row.taxDeadlineId ?? undefined,
      bookkeepingEntryId: row.bookkeepingEntryId ?? undefined,
      salesTaxRecordId: row.salesTaxRecordId ?? undefined,
      payrollRecordId: row.payrollRecordId ?? undefined,
      payrollTaxRecordId: row.payrollTaxRecordId ?? undefined,
      taskId: row.taskId ?? undefined,
      documentLabel: row.documentLabel ?? undefined,
    };
    const key = `${row.userId}|${entityKey(ref)}`;
    const list = grouped.get(key) ?? [];
    list.push(row);
    grouped.set(key, list);
  }

  const toCreate: Prisma.NotificationCreateManyInput[] = [];
  const toUpdate: Array<{
    id: string;
    title: string;
    message: string;
    fieldLabel: string | undefined;
  }> = [];
  const toClear: string[] = [];

  for (const item of pending) {
    for (const user of recipients) {
      const key = `${user.id}|${entityKey(item)}`;
      const rows = grouped.get(key) ?? [];
      const active = rows.filter((row) => !row.cleared);
      toClear.push(...active.slice(1).map((row) => row.id));

      if (active.length === 0) {
        if (rows.length > 0) continue;
        toCreate.push({
          userId: user.id,
          type: item.type,
          title: item.title,
          message: item.message,
          taxDeadlineId: item.taxDeadlineId,
          bookkeepingEntryId: item.bookkeepingEntryId,
          salesTaxRecordId: item.salesTaxRecordId,
          payrollRecordId: item.payrollRecordId,
          payrollTaxRecordId: item.payrollTaxRecordId,
          taskId: item.taskId,
          documentLabel: item.documentLabel,
          fieldLabel: item.fieldLabel,
          notifyClientId: item.notifyClientId,
          pagePath: item.pagePath,
          clientName: item.clientName,
        });
        continue;
      }

      const keep = active[0];
      if (
        keep.fieldLabel !== item.fieldLabel ||
        keep.title !== item.title ||
        keep.message !== item.message
      ) {
        toUpdate.push({
          id: keep.id,
          title: item.title,
          message: item.message,
          fieldLabel: item.fieldLabel,
        });
      }
    }
  }

  if (toCreate.length > 0) {
    await prisma.notification.createMany({ data: toCreate });
  }
  if (toUpdate.length > 0) {
    await Promise.all(
      toUpdate.map((row) =>
        prisma.notification.update({
          where: { id: row.id },
          data: {
            title: row.title,
            message: row.message,
            fieldLabel: row.fieldLabel,
          },
        }),
      ),
    );
  }
  if (toClear.length > 0) {
    await prisma.notification.updateMany({
      where: { id: { in: toClear } },
      data: { cleared: true, read: true },
    });
  }
}

export async function syncDeadlineNotifications() {
  const [recipients, completedKeys] = await Promise.all([
    getDeadlineRecipients(),
    completedDeadlineSourceKeys(),
  ]);
  const pending: DeadlineNotificationRef[] = [];

  const [
    taxDeadlines,
    bookkeepingRecords,
    bookkeepingEntries,
    salesTaxRecords,
    payrollRecords,
    payrollTaxRecords,
    tasks,
    budgetSubscriptions,
    marketingBudgets,
    annualReports,
  ] = await Promise.all([
    prisma.taxDeadline.findMany({
      where: { status: { not: TaxDeadlineStatus.FILED } },
      include: { client: { select: { name: true } } },
    }),
    prisma.bookkeepingRecord.findMany({
      where: { status: { not: BookkeepingRecordStatus.COMPLETED } },
      include: { client: { select: { name: true } } },
    }),
    prisma.bookkeepingEntry.findMany({
      where: { reconciliationStatus: { notIn: [FilingStatus.FILED] } },
      include: { client: { select: { name: true } } },
    }),
    prisma.salesTaxRecord.findMany({
      include: { client: { select: { name: true } } },
    }),
    prisma.payrollRecord.findMany({
      where: { status: { notIn: [PayrollStatus.FILED] } },
      include: { client: { select: { name: true } } },
    }),
    prisma.payrollTaxRecord.findMany({
      where: { status: { notIn: [PayrollStatus.FILED] } },
      include: { client: { select: { name: true } } },
    }),
    prisma.task.findMany({
      where: { status: { not: TaskStatus.COMPLETED } },
      include: {
        client: { select: { name: true } },
        assignee: { select: { firstName: true } },
      },
    }),
    prisma.budgetSubscription.findMany({
      where: { status: BudgetSubscriptionStatus.ACTIVE },
    }),
    prisma.marketingBudget.findMany({
      where: { status: BudgetSubscriptionStatus.ACTIVE },
    }),
    prisma.annualReportTrackerRecord.findMany({
      select: { id: true, companyName: true, dueDate: true, createdAt: true },
    }),
  ]);

  const statusUpdates: { id: string; status: TaxDeadlineStatus }[] = [];

  for (const deadline of taxDeadlines) {
    const days = daysUntilDue(deadline.dueDate);
    let status: TaxDeadlineStatus = TaxDeadlineStatus.UPCOMING;
    if (days < 0) status = TaxDeadlineStatus.OVERDUE;
    else if (days <= 7) status = TaxDeadlineStatus.DUE_SOON;

    if (status !== deadline.status) {
      statusUpdates.push({ id: deadline.id, status });
    }

    pushEligible(pending, deadline.dueDate, deadline.createdAt, "Tax deadline", {
      type: NotificationType.TAX_DEADLINE,
      taxDeadlineId: deadline.id,
      notifyClientId: deadline.clientId,
      pagePath: `/clients/${deadline.clientId}`,
      clientName: deadline.client.name,
      message: `${deadline.client.name} — ${deadline.taxType} due ${formatDueDateLabel(deadline.dueDate)}`,
    });
  }

  if (statusUpdates.length > 0) {
    await Promise.all(
      statusUpdates.map((u) =>
        prisma.taxDeadline.update({
          where: { id: u.id },
          data: { status: u.status },
        }),
      ),
    );
  }

  for (const record of bookkeepingRecords) {
    if (!record.dueDate || !record.clientId || !record.client) continue;
    const clientName = record.client.name;
    pushEligible(pending, record.dueDate, record.createdAt, "Bookkeeping deadline", {
      type: NotificationType.BOOKKEEPING_DEADLINE,
      documentLabel: `bookkeeping-record:${record.id}`,
      notifyClientId: record.clientId,
      pagePath: `/clients/${record.clientId}/bookkeeping`,
      clientName,
      message: `${clientName} — bookkeeping due ${formatDueDateLabel(record.dueDate)}`,
    });
  }

  for (const entry of bookkeepingEntries) {
    if (!entry.dueDate) continue;
    pushEligible(pending, entry.dueDate, entry.createdAt, "Bookkeeping deadline", {
      type: NotificationType.BOOKKEEPING_DEADLINE,
      bookkeepingEntryId: entry.id,
      notifyClientId: entry.clientId,
      pagePath: `/clients/${entry.clientId}/bookkeeping`,
      clientName: entry.client.name,
      message: `${entry.client.name} — ${entry.period} bookkeeping due ${formatDueDateLabel(entry.dueDate)}`,
    });
  }

  for (const record of salesTaxRecords) {
    if (!record.dueDate || !record.clientId || !record.client) continue;
    const clientName = record.client.name;
    pushEligible(pending, record.dueDate, record.createdAt, "Sales tax deadline", {
      type: NotificationType.SALES_TAX_DEADLINE,
      salesTaxRecordId: record.id,
      notifyClientId: record.clientId,
      pagePath: `/clients/${record.clientId}/sales-tax`,
      clientName,
      message: `${clientName} — ${salesTaxScheduleLabel(record.schedule).toLowerCase()} sales tax due ${formatDueDateLabel(record.dueDate)}`,
    });
  }

  for (const record of payrollRecords) {
    if (!record.dueDate) continue;
    pushEligible(pending, record.dueDate, record.createdAt, "Payroll deadline", {
      type: NotificationType.PAYROLL_DEADLINE,
      payrollRecordId: record.id,
      notifyClientId: record.clientId,
      pagePath: `/clients/${record.clientId}/payroll`,
      clientName: record.client.name,
      message: `${record.client.name} — payroll due ${formatDueDateLabel(record.dueDate)}`,
    });
  }

  for (const record of payrollTaxRecords) {
    if (!record.dueDate) continue;
    pushEligible(pending, record.dueDate, record.createdAt, "Payroll tax deadline", {
      type: NotificationType.PAYROLL_TAX_DEADLINE,
      payrollTaxRecordId: record.id,
      documentLabel: `payroll-tax:${record.id}`,
      notifyClientId: record.clientId,
      pagePath: `/clients/${record.clientId}/payroll-tax`,
      clientName: record.client.name,
      message: `${record.client.name} — payroll tax due ${formatDueDateLabel(record.dueDate)}`,
    });
  }

  for (const task of tasks) {
    if (!task.dueDate) continue;
    const clientPart = task.client?.name ? `${task.client.name} — ` : "";
    pushEligible(pending, task.dueDate, task.createdAt, "Task", {
      type: NotificationType.TASK_DUE,
      taskId: task.id,
      notifyClientId: task.clientId ?? undefined,
      pagePath: "/tasks",
      clientName: task.client?.name,
      message: `${clientPart}${task.title} assigned to ${task.assignee.firstName}, due ${formatDueDateLabel(task.dueDate)}`,
    });
  }

  for (const record of budgetSubscriptions) {
    if (!record.renewalDate) continue;
    pushEligible(pending, record.renewalDate, record.createdAt, "Subscription renewal", {
      type: NotificationType.ADDITIONAL_WORK_LOG,
      documentLabel: `budget:${record.id}`,
      pagePath: "/business-essentials/budget-subscription",
      message: `${record.softwareName} (${record.category}) renews ${formatDueDateLabel(record.renewalDate)}`,
    });
  }

  for (const record of marketingBudgets) {
    if (!record.renewalDate) continue;
    pushEligible(pending, record.renewalDate, record.createdAt, "Marketing budget renewal", {
      type: NotificationType.ADDITIONAL_WORK_LOG,
      documentLabel: `marketing-budget:${record.id}`,
      pagePath: "/business-essentials/budget-subscription",
      message: `${record.softwareName} (${record.category}) renews ${formatDueDateLabel(record.renewalDate)}`,
    });
  }

  for (const record of annualReports) {
    const dueDate = parseFlexibleDate(record.dueDate);
    if (!dueDate) continue;
    const name = record.companyName.trim() || "Annual report";
    pushEligible(pending, dueDate, record.createdAt, "Annual report", {
      type: NotificationType.ADDITIONAL_WORK_LOG,
      documentLabel: `annual-report:${record.id}`,
      pagePath: "/workflow/annual-report-tracker",
      clientName: name,
      message: `${name} — annual report due ${formatDueDateLabel(dueDate)}`,
    });
  }

  await notifyAdminsBatch(
    recipients,
    pending.filter((item) => {
      const sourceKey = deadlineSourceKeyFromNotification(item);
      return !sourceKey || !completedKeys.has(sourceKey);
    }),
  );
}

export async function notifyTaskAssignment({
  taskId,
  title,
  assigneeId,
  assigneeName,
  assignerName,
  assignerRole,
}: {
  taskId: string;
  title: string;
  assigneeId: string;
  assigneeName: string;
  assignerName: string;
  assignerRole: Role;
}) {
  await prisma.notification.create({
    data: {
      userId: assigneeId,
      type: NotificationType.TASK_ASSIGNED,
      title: "New task assigned",
      message: `${assignerName} assigned you: ${title}`,
      taskId,
    },
  });

  const admins = await getAdminRecipients();
  if (admins.length > 0) {
    await prisma.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        type: NotificationType.TASK_ASSIGNED_ALERT,
        title: "Task assigned to employee",
        message: `${assignerName} (${assignerRole.toLowerCase()}) assigned "${title}" to ${assigneeName}`,
        taskId,
      })),
    });
  }

  scheduleDeadlineSync();
}
