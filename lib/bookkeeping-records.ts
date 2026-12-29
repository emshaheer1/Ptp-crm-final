import {
  BookkeepingRecordStatus,
  BookkeepingSchedule,
} from "@prisma/client";
import { tableStatusClassName } from "@/lib/table-status";

export const BOOKKEEPING_SCHEDULE_OPTIONS: {
  value: BookkeepingSchedule;
  label: string;
}[] = [
  { value: BookkeepingSchedule.MONTHLY, label: "Monthly" },
  { value: BookkeepingSchedule.QUARTERLY, label: "Quarterly" },
  { value: BookkeepingSchedule.ANNUALLY, label: "Annually" },
];

export const BOOKKEEPING_RECORD_STATUS_OPTIONS: {
  value: BookkeepingRecordStatus;
  label: string;
}[] = [
  { value: BookkeepingRecordStatus.PENDING, label: "Pending" },
  { value: BookkeepingRecordStatus.NOT_STARTED, label: "Not Started" },
  { value: BookkeepingRecordStatus.IN_PROGRESS, label: "In Progress" },
  { value: BookkeepingRecordStatus.COMPLETED, label: "Completed" },
];

export function bookkeepingScheduleLabel(value: BookkeepingSchedule | string) {
  return (
    BOOKKEEPING_SCHEDULE_OPTIONS.find((o) => o.value === value)?.label ?? value
  );
}

export function bookkeepingRecordStatusLabel(
  value: BookkeepingRecordStatus | string
) {
  return (
    BOOKKEEPING_RECORD_STATUS_OPTIONS.find((o) => o.value === value)?.label ??
    String(value).replace(/_/g, " ")
  );
}

/** Colored text for table status cells. */
export function bookkeepingRecordStatusClassName(
  status: BookkeepingRecordStatus | string
) {
  return tableStatusClassName(bookkeepingRecordStatusLabel(status));
}

export function isDescriptionRequired(
  status: BookkeepingRecordStatus | string
) {
  return (
    status === BookkeepingRecordStatus.PENDING ||
    status === BookkeepingRecordStatus.NOT_STARTED
  );
}
