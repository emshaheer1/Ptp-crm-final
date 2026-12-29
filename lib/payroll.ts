import { PaySchedule, PayrollStatus } from "@prisma/client";
import { tableStatusClassName } from "@/lib/table-status";

export const PAY_SCHEDULE_OPTIONS: { value: PaySchedule; label: string }[] = [
  { value: PaySchedule.WEEKLY, label: "Weekly" },
  { value: PaySchedule.BI_WEEKLY, label: "Bi-Weekly" },
  { value: PaySchedule.MONTHLY, label: "Monthly" },
  { value: PaySchedule.SEMI_MONTHLY, label: "Semi-Monthly" },
  { value: PaySchedule.QUARTERLY, label: "Quarterly" },
  { value: PaySchedule.YEARLY, label: "Annually" },
];

export const PAYROLL_STATUS_OPTIONS: { value: PayrollStatus; label: string }[] = [
  { value: PayrollStatus.NOT_STARTED, label: "Not Started" },
  { value: PayrollStatus.OVERDUE, label: "Overdue" },
  { value: PayrollStatus.FILED, label: "Filed" },
];

export function payScheduleLabel(value: PaySchedule | string) {
  return PAY_SCHEDULE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function payrollStatusLabel(value: PayrollStatus | string) {
  return PAYROLL_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

/** Colored text for table status cells. */
export function payrollStatusClassName(status: PayrollStatus | string) {
  return tableStatusClassName(payrollStatusLabel(status));
}
