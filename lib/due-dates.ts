import { zonedDateParts } from "@/lib/timezone";

/** Calendar-day helpers for due-date notifications. */

export const DUE_SOON_DAYS = 7;
export const DEADLINE_STAGE_COMING_UP_MAX = 7;
export const DEADLINE_STAGE_DUE_SOON_MAX = 3;
export const DEADLINE_STAGE_ONE_DAY_MAX = 1;

export const DEADLINE_NOTIFICATION_STAGES = [
  "coming-up",
  "due-soon",
  "one-day",
  "overdue",
] as const;

export type DeadlineNotificationStage =
  (typeof DEADLINE_NOTIFICATION_STAGES)[number];

function startOfLocalDay(year: number, month: number, day: number) {
  return new Date(year, month, day);
}

/** Treat stored timestamps from HTML date inputs as a calendar day (UTC date parts). */
export function dueCalendarDate(dueDate: Date) {
  return startOfLocalDay(
    dueDate.getUTCFullYear(),
    dueDate.getUTCMonth(),
    dueDate.getUTCDate(),
  );
}

export function todayCalendarDate() {
  const parts = zonedDateParts(new Date());
  return startOfLocalDay(parts.year, parts.month - 1, parts.day);
}

export function daysUntilDue(dueDate: Date) {
  return daysUntilDueAsOf(dueDate, todayCalendarDate());
}

export function daysUntilDueAsOf(dueDate: Date, asOf: Date) {
  const due = dueCalendarDate(dueDate).getTime();
  const day = startOfLocalDay(
    asOf.getFullYear(),
    asOf.getMonth(),
    asOf.getDate(),
  ).getTime();
  return Math.round((due - day) / 86_400_000);
}

/** True when the due date is overdue or within the next `days` calendar days (inclusive). */
export function isWithinDueWindow(dueDate: Date, days = DUE_SOON_DAYS) {
  return daysUntilDue(dueDate) <= days;
}

export function isOverdueDate(dueDate: Date) {
  return daysUntilDue(dueDate) < 0;
}

/** Current notification milestone for a due date, or null if more than 7 days away. */
export function deadlineNotificationStage(
  dueDate: Date,
): DeadlineNotificationStage | null {
  const days = daysUntilDue(dueDate);
  if (days < 0) return "overdue";
  if (days <= DEADLINE_STAGE_ONE_DAY_MAX) return "one-day";
  if (days <= DEADLINE_STAGE_DUE_SOON_MAX) return "due-soon";
  if (days <= DEADLINE_STAGE_COMING_UP_MAX) return "coming-up";
  return null;
}

export function parseFlexibleDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const trimmed = value.trim();
  if (!trimmed) return null;

  const isoDay = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDay) {
    return new Date(Date.UTC(Number(isoDay[1]), Number(isoDay[2]) - 1, Number(isoDay[3])));
  }

  const usDay = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (usDay) {
    return new Date(
      Date.UTC(Number(usDay[3]), Number(usDay[1]) - 1, Number(usDay[2])),
    );
  }

  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? new Date(parsed) : null;
}

export function formatDueDateLabel(dueDate: Date) {
  return dueCalendarDate(dueDate).toLocaleDateString();
}
