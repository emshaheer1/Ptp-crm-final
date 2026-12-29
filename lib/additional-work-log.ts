export const WORK_LOG_ADMIN_NAMES = ["Samiya", "Anjali", "Rafiq", "Usama"] as const;

export type WorkLogAdminName = (typeof WORK_LOG_ADMIN_NAMES)[number];

export const WORK_LOG_BILLING_STATUSES = [
  "Required",
  "Not Required",
] as const;

export const WORK_LOG_INVOICE_STATUSES = [
  "Invoiced",
  "Not Invoiced",
] as const;

export function isWorkLogAdminName(value: string): value is WorkLogAdminName {
  return WORK_LOG_ADMIN_NAMES.includes(value as WorkLogAdminName);
}
