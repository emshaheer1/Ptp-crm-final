import { ACTIVITY_MODULES } from "@/lib/activity-log-display";

export const activityPaths = {
  clients: (clientId: string) => `/clients/${clientId}`,
  clientRecords: (clientId: string) => `/clients/${clientId}`,
  bookkeepingRecords: (clientId?: string | null) =>
    clientId ? `/clients/${clientId}/bookkeeping` : "/clients",
  bookkeepingCalendar: (clientId?: string | null) =>
    clientId ? `/clients/${clientId}/bookkeeping` : "/clients",
  bookkeepingEntries: (clientId: string) => `/clients/${clientId}/bookkeeping`,
  dizaBookkeeping: () => "/clients/diza/bookkeeping",
  salesTaxGlobal: (clientId?: string | null) =>
    clientId ? `/clients/${clientId}/sales-tax` : "/clients",
  salesTaxClient: (clientId: string) => `/clients/${clientId}/sales-tax`,
  payroll: (clientId: string) => `/clients/${clientId}/payroll`,
  payrollTax: (clientId: string) => `/clients/${clientId}/payroll-tax`,
  taxReturns: (clientId: string) => `/clients/${clientId}/tax-returns`,
  taxDeadlines: (clientId: string) => `/clients/${clientId}`,
  tasks: () => "/tasks",
  deadlines: () => "/workflow/deadlines",
  additionalWorkLog: () => "/workflow/additional-work-log",
  taxTracker: () => "/workflow/tax-tracker",
  newTaxTracker: () => "/workflow/new-tax-tracker",
  franchiseTaxTracker: () => "/workflow/franchise-tax-tracker",
  annualReportTracker: () => "/workflow/annual-report-tracker",
  mailTracking: () => "/workflow/mail-tracking",
  ptoSheet: () => "/pto-sheet",
  holidayCalendar: () => "/pto-holiday-calendar",
  deadlineCalendar: () => "/workflow/deadline-calendar",
  clientChargeSheet: () => "/business-essentials/client-charge-sheet",
  budgetSubscription: () => "/business-essentials/budget-subscription",
  stateBusinessRegistration: () => "/business-essentials/state-business-registration",
  users: () => "/admin/users",
  taskNotifications: () => "/task-notifications",
};

export function getActivityRecordHref(log: {
  module: string;
  entityPath?: string | null;
  entityId?: string | null;
}) {
  if (log.entityPath) return log.entityPath;

  if (!log.entityId) return null;

  switch (log.module) {
    case ACTIVITY_MODULES.CLIENTS:
    case ACTIVITY_MODULES.CLIENT_CONFIDENTIAL:
      return activityPaths.clients(log.entityId);
    case ACTIVITY_MODULES.CLIENT_RECORDS:
      return null;
    case ACTIVITY_MODULES.BOOKKEEPING_CALENDAR:
      return activityPaths.bookkeepingEntries(log.entityId);
    case ACTIVITY_MODULES.BOOKKEEPING_RECORDS:
    case ACTIVITY_MODULES.BOOKKEEPING_ENTRIES:
      return null;
    case ACTIVITY_MODULES.DIZA_BOOKKEEPING:
      return activityPaths.dizaBookkeeping();
    case ACTIVITY_MODULES.SALES_TAX:
      return null;
    case ACTIVITY_MODULES.PAYROLL:
    case ACTIVITY_MODULES.PAYROLL_TAX:
    case ACTIVITY_MODULES.TAX_RETURNS:
    case ACTIVITY_MODULES.TAX_DEADLINES:
      return null;
    case ACTIVITY_MODULES.TASKS:
      return activityPaths.tasks();
    case ACTIVITY_MODULES.ADDITIONAL_WORK_LOG:
      return activityPaths.additionalWorkLog();
    case ACTIVITY_MODULES.TAX_TRACKER:
      return activityPaths.taxTracker();
    case ACTIVITY_MODULES.NEW_TAX_TRACKER:
      return activityPaths.newTaxTracker();
    case ACTIVITY_MODULES.FRANCHISE_TAX_TRACKER:
      return activityPaths.franchiseTaxTracker();
    case ACTIVITY_MODULES.ANNUAL_REPORT_TRACKER:
      return activityPaths.annualReportTracker();
    case ACTIVITY_MODULES.PTO_SHEET:
      return activityPaths.ptoSheet();
    case ACTIVITY_MODULES.HOLIDAY_CALENDAR:
      return activityPaths.holidayCalendar();
    case ACTIVITY_MODULES.DEADLINE_CALENDAR:
      return activityPaths.deadlineCalendar();
    case ACTIVITY_MODULES.CLIENT_CHARGE_SHEET:
      return activityPaths.clientChargeSheet();
    case ACTIVITY_MODULES.STATE_BUSINESS_REGISTRATION:
      return activityPaths.stateBusinessRegistration();
    case ACTIVITY_MODULES.MAIL_TRACKING:
      return activityPaths.mailTracking();
    case ACTIVITY_MODULES.BUDGET_SUBSCRIPTION:
    case ACTIVITY_MODULES.MARKETING_BUDGET:
      return activityPaths.budgetSubscription();
    case ACTIVITY_MODULES.USERS:
      return activityPaths.users();
    case ACTIVITY_MODULES.TEAM_NOTIFY:
      return activityPaths.taskNotifications();
    default:
      return null;
  }
}
