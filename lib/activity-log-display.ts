import { ActivityAction, Role } from "@prisma/client";

export const ACTIVITY_LOG_PAGE_SIZE = 50;

export const ACTIVITY_MODULES = {
  CLIENTS: "Clients",
  CLIENT_CONFIDENTIAL: "Client Confidential Data",
  CLIENT_RECORDS: "Client Records",
  BOOKKEEPING_RECORDS: "Bookkeeping Records",
  BOOKKEEPING_CALENDAR: "Bookkeeping Calendar",
  BOOKKEEPING_ENTRIES: "Bookkeeping Entries",
  DIZA_BOOKKEEPING: "Diza Bookkeeping",
  SALES_TAX: "Sales Tax",
  PAYROLL: "Payroll",
  PAYROLL_TAX: "Payroll Tax",
  TAX_RETURNS: "Tax Returns",
  TAX_DEADLINES: "Tax Deadlines",
  TASKS: "Tasks",
  ADDITIONAL_WORK_LOG: "Additional Work Log",
  TAX_TRACKER: "Old Tax Tracker",
  NEW_TAX_TRACKER: "New Tax Tracker",
  FRANCHISE_TAX_TRACKER: "Franchise Tax Tracker",
  ANNUAL_REPORT_TRACKER: "Annual Report Tracker",
  PTO_SHEET: "PTO Sheet",
  HOLIDAY_CALENDAR: "Holiday Calendar",
  DEADLINE_CALENDAR: "Deadline Calendar",
  CLIENT_CHARGE_SHEET: "Client Charge Sheet",
  STATE_BUSINESS_REGISTRATION: "State Business Registration",
  MAIL_TRACKING: "Mail Tracking",
  BUDGET_SUBSCRIPTION: "Budget Subscription",
  MARKETING_BUDGET: "Marketing Budget",
  TEAM_NOTIFY: "Task Notification",
  USERS: "Users",
} as const;

export function activityActionLabel(action: ActivityAction | string) {
  switch (action) {
    case ActivityAction.CREATE:
      return "Created";
    case ActivityAction.UPDATE:
      return "Updated";
    case ActivityAction.DELETE:
      return "Deleted";
    case ActivityAction.SEEN:
      return "Seen";
    default:
      return String(action);
  }
}

export function activityActionClassName(action: ActivityAction | string) {
  switch (action) {
    case ActivityAction.CREATE:
      return "font-semibold text-emerald-600";
    case ActivityAction.UPDATE:
      return "font-semibold text-sky-600";
    case ActivityAction.DELETE:
      return "font-semibold text-red-600";
    case ActivityAction.SEEN:
      return "font-semibold text-violet-600";
    default:
      return "font-semibold text-slate-600";
  }
}

export function activityRoleLabel(role: Role | string) {
  return String(role).charAt(0) + String(role).slice(1).toLowerCase();
}

function activityNoun(module: string) {
  const words = module.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "record";
  const last = words[words.length - 1] ?? "";
  if (last.endsWith("ies")) {
    words[words.length - 1] = `${last.slice(0, -3)}y`;
  } else if (last.endsWith("s") && !last.endsWith("ss")) {
    words[words.length - 1] = last.slice(0, -1);
  }
  return words.join(" ");
}

export function activityFeedHeadline(log: {
  userName: string;
  action: ActivityAction | string;
  module: string;
}) {
  const verb = activityActionLabel(log.action).toLowerCase();
  const noun = activityNoun(log.module) || "record";
  const article = /^[aeiou]/.test(noun) ? "an" : "the";
  return `${log.userName} ${verb} ${article} ${noun}.`;
}

export function activityFeedSubtitle(log: {
  module: string;
  entityLabel?: string | null;
  description: string;
}) {
  return log.entityLabel?.trim() || log.description || log.module;
}
