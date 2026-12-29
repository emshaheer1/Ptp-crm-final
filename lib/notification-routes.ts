import { NotificationType } from "@prisma/client";

export const DEADLINE_NOTIFICATION_TYPES: NotificationType[] = [
  NotificationType.TAX_DEADLINE,
  NotificationType.BOOKKEEPING_DEADLINE,
  NotificationType.SALES_TAX_DEADLINE,
  NotificationType.PAYROLL_DEADLINE,
  NotificationType.PAYROLL_TAX_DEADLINE,
  NotificationType.TASK_DUE,
  NotificationType.ADDITIONAL_WORK_LOG,
  NotificationType.PTO_DENIED,
];

export type DeadlineNotificationLinks = {
  type: NotificationType | string;
  pagePath?: string | null;
  notifyClientId?: string | null;
  taxDeadline?: { clientId: string } | null;
  bookkeepingEntry?: { clientId: string } | null;
  salesTaxRecord?: { clientId: string | null } | null;
  payrollRecord?: { clientId: string } | null;
  payrollTaxRecord?: { clientId: string } | null;
};

export function getDeadlineNotificationHref(notification: DeadlineNotificationLinks) {
  if (notification.pagePath) return notification.pagePath;

  switch (notification.type) {
    case NotificationType.TAX_DEADLINE:
      return notification.taxDeadline
        ? `/clients/${notification.taxDeadline.clientId}`
        : notification.notifyClientId
          ? `/clients/${notification.notifyClientId}`
          : null;
    case NotificationType.BOOKKEEPING_DEADLINE:
      if (notification.bookkeepingEntry) {
        return `/clients/${notification.bookkeepingEntry.clientId}/bookkeeping`;
      }
      return notification.notifyClientId
        ? `/clients/${notification.notifyClientId}/bookkeeping`
        : null;
    case NotificationType.SALES_TAX_DEADLINE:
      return notification.salesTaxRecord?.clientId
        ? `/clients/${notification.salesTaxRecord.clientId}/sales-tax`
        : notification.notifyClientId
          ? `/clients/${notification.notifyClientId}/sales-tax`
          : null;
    case NotificationType.PAYROLL_DEADLINE:
      return notification.payrollRecord
        ? `/clients/${notification.payrollRecord.clientId}/payroll`
        : notification.notifyClientId
          ? `/clients/${notification.notifyClientId}/payroll`
          : null;
    case NotificationType.PAYROLL_TAX_DEADLINE:
      return notification.payrollTaxRecord
        ? `/clients/${notification.payrollTaxRecord.clientId}/payroll-tax`
        : notification.notifyClientId
          ? `/clients/${notification.notifyClientId}/payroll-tax`
          : null;
    case NotificationType.PTO_DENIED:
      return "/pto-request";
    case NotificationType.ADDITIONAL_WORK_LOG:
      return "/business-essentials/budget-subscription";
    case "TASK_ASSIGNED":
    case "TASK_ASSIGNED_ALERT":
    case "TASK_DUE":
      return "/tasks";
    default:
      return notification.notifyClientId
        ? `/clients/${notification.notifyClientId}`
        : null;
  }
}
