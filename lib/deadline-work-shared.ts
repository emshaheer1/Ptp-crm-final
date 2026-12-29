import { daysUntilDueAsOf } from "@/lib/due-dates";

/** Records created before this day are historical and never get deadline alerts. */
export const DEADLINE_NOTIFICATION_CUTOFF = new Date(2026, 7, 23);

export const DEADLINE_WORK_STATUSES = ["Pending", "Completed"] as const;
export type DeadlineWorkStatusLabel = (typeof DEADLINE_WORK_STATUSES)[number];

export const DEADLINE_SOURCE_KEY_PATTERN =
  /^(bookkeeping-record|bookkeeping-entry|sales-tax|payroll|payroll-tax|payroll-tax-withdrawal|tax-deadline|task|annual-report|budget|marketing-budget):.+$/;

export type DeadlineNotificationSource = {
  type: string;
  documentLabel?: string | null;
  taxDeadlineId?: string | null;
  bookkeepingEntryId?: string | null;
  salesTaxRecordId?: string | null;
  payrollRecordId?: string | null;
  payrollTaxRecordId?: string | null;
  taskId?: string | null;
};

export function workStatusLabel(
  status?: string | null,
): DeadlineWorkStatusLabel {
  return status === "COMPLETED" || status === "Completed" ? "Completed" : "Pending";
}

export function normalizeDeadlineSourceKey(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  if (raw.startsWith("payroll-tax-due:")) {
    return `payroll-tax:${raw.slice("payroll-tax-due:".length)}`;
  }
  return raw;
}

export function deadlineSourceKeyFromNotification(
  notification: DeadlineNotificationSource,
): string | null {
  const fromLabel = normalizeDeadlineSourceKey(notification.documentLabel);
  if (fromLabel) return fromLabel;
  if (notification.taxDeadlineId) return `tax-deadline:${notification.taxDeadlineId}`;
  if (notification.bookkeepingEntryId) {
    return `bookkeeping-entry:${notification.bookkeepingEntryId}`;
  }
  if (notification.salesTaxRecordId) return `sales-tax:${notification.salesTaxRecordId}`;
  if (notification.payrollRecordId) return `payroll:${notification.payrollRecordId}`;
  if (notification.payrollTaxRecordId) {
    return `payroll-tax:${notification.payrollTaxRecordId}`;
  }
  if (notification.taskId && notification.type === "TASK_DUE") {
    return `task:${notification.taskId}`;
  }
  return null;
}

export function isNewDeadlineRecord(createdAt: Date) {
  return createdAt.getTime() >= DEADLINE_NOTIFICATION_CUTOFF.getTime();
}

export function wasEnteredAlreadyOverdue(dueDate: Date, createdAt: Date) {
  return daysUntilDueAsOf(dueDate, createdAt) < 0;
}

export function canNotifyDeadline(createdAt: Date, dueDate: Date) {
  return isNewDeadlineRecord(createdAt) && !wasEnteredAlreadyOverdue(dueDate, createdAt);
}

export function isValidDeadlineSourceKey(value: string) {
  return DEADLINE_SOURCE_KEY_PATTERN.test(value);
}

export function workStatusToEnum(status: DeadlineWorkStatusLabel) {
  return status === "Completed" ? "COMPLETED" : "PENDING";
}
