import { Role } from "@prisma/client";
import { ANNUAL_REPORT_TRACKER_COLUMNS } from "@/lib/annual-report-tracker";
import { FRANCHISE_TAX_TRACKER_COLUMNS } from "@/lib/franchise-tax-tracker";
import { TAX_TRACKER_COLUMNS } from "@/lib/tax-tracker";
import { bindPathToClient } from "@/lib/source-page-path";

export const TEAM_NOTIFY_CACHE_KEY = "notifications:team-notify";
export const TEAM_NOTIFY_TYPE = "TEAM_NOTIFY";
export const TEAM_NOTIFY_UPDATED_EVENT = "team-notifications-updated";
export const NONE_CLIENT_VALUE = "__none__";
export const GENERAL_FIELD = "General";

export const NOTIFY_TEAM_ROLES = [
  { value: Role.ADMIN, label: "Admin" },
  { value: Role.MANAGER, label: "Manager" },
  { value: Role.EMPLOYEE, label: "Employee" },
] as const;

export const NOTIFY_TEAM_MESSAGES = [
  { key: "review", label: "Review" },
  { key: "email-to-client", label: "Email to client" },
  { key: "call-client", label: "Call client" },
  { key: "request-documents", label: "Request documents" },
  { key: "follow-up", label: "Follow up" },
  { key: "please-file", label: "Please file" },
  { key: "needs-correction", label: "Needs correction" },
  { key: "ready-for-review", label: "Ready for review" },
  { key: "urgent", label: "Urgent" },
  { key: "complete-this-field", label: "Complete this field" },
  { key: "check-status", label: "Check status" },
  { key: "update-records", label: "Update records" },
] as const;

export type NotifyTeamMessageKey = (typeof NOTIFY_TEAM_MESSAGES)[number]["key"];

export type NotifyTeamPageContext = {
  document: string;
  fields: string[];
  clientId: string | null;
  pagePath: string;
};

const CLIENT_LIST_SLUGS = new Set([
  "new",
  "business",
  "individual",
  "diza",
  "records",
  "bookkeeping",
  "sales-tax",
]);

/** Notify Team is only shown on pages that have working tables/records. */
export function isNotifyTeamPage(pathname: string) {
  const path = pathname || "/";
  if (
    path === "/" ||
    path === "/chat" ||
    path === "/notifications" ||
    path === "/task-notifications" ||
    path === "/activity-log" ||
    path === "/clients/new" ||
    path.startsWith("/admin/login-history")
  ) {
    return false;
  }

  return (
    path.startsWith("/clients") ||
    path.startsWith("/tasks") ||
    path.startsWith("/workflow") ||
    path.startsWith("/business-essentials") ||
    path.startsWith("/pto-sheet") ||
    path.startsWith("/pto-request") ||
    path.startsWith("/pto-holiday-calendar") ||
    path.startsWith("/admin/users")
  );
}

const DEFAULT_FIELDS = [
  GENERAL_FIELD,
  "Status",
  "Due date",
  "Notes",
  "Amount",
];

function uniqueFields(fields: string[]) {
  const seen = new Set<string>();
  const next = [GENERAL_FIELD];
  for (const field of fields) {
    const label = field.trim();
    if (!label || seen.has(label) || label === GENERAL_FIELD) continue;
    seen.add(label);
    next.push(label);
  }
  return next;
}

export function isNotifyTeamMessageKey(value: string): value is NotifyTeamMessageKey {
  return NOTIFY_TEAM_MESSAGES.some((item) => item.key === value);
}

export function notifyTeamMessageLabel(key: string) {
  return NOTIFY_TEAM_MESSAGES.find((item) => item.key === key)?.label ?? key;
}

export function pagePathForNotify(pathname: string, selectedClientId: string) {
  return bindPathToClient(pathname || "/", selectedClientId);
}

export function clientIdFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/clients\/([^/]+)/);
  if (!match) return null;
  if (CLIENT_LIST_SLUGS.has(match[1])) return null;
  return match[1];
}

export function getNotifyTeamPageContext(pathname: string): NotifyTeamPageContext {
  const pagePath = pathname || "/";
  const clientId = clientIdFromPath(pagePath);

  if (pagePath === "/") {
    return { document: "Dashboard", fields: uniqueFields(DEFAULT_FIELDS), clientId, pagePath };
  }
  if (pagePath === "/clients") {
    return { document: "All Clients", fields: uniqueFields(["Name", "Email", "Phone", "Status", "Category"]), clientId, pagePath };
  }
  if (pagePath === "/clients/new") {
    return { document: "Add New Client", fields: uniqueFields(["Name", "Email", "Phone", "Status", "Category"]), clientId, pagePath };
  }
  if (pagePath === "/clients/business") {
    return { document: "Business Clients", fields: uniqueFields(["Name", "Email", "Phone", "Status"]), clientId, pagePath };
  }
  if (pagePath === "/clients/individual") {
    return { document: "Individual Clients", fields: uniqueFields(["Name", "Email", "Phone", "Status"]), clientId, pagePath };
  }
  if (pagePath === "/clients/diza") {
    return { document: "Diza Clients", fields: uniqueFields(["Name", "Email", "Phone", "Status"]), clientId, pagePath };
  }
  if (pagePath === "/clients/diza/bookkeeping") {
    return { document: "Diza Bookkeeping", fields: uniqueFields(["Month", "Status", "Notes", "Due date"]), clientId, pagePath };
  }

  const clientModule = pagePath.match(
    /^\/clients\/[^/]+\/(bookkeeping|payroll|payroll-tax|sales-tax|tax-returns)$/,
  );
  if (clientModule) {
    const moduleFields: Record<string, string[]> = {
      bookkeeping: ["Period", "Status", "Due date", "Notes"],
      payroll: ["Pay schedule", "Status", "Due date", "Amount", "Notes"],
      "payroll-tax": ["Form", "Status", "Due date", "Amount", "Notes"],
      "sales-tax": ["Period", "Amount", "Status", "Due date", "Schedule"],
      "tax-returns": TAX_TRACKER_COLUMNS.map((col) => col.label),
    };
    const documentMap: Record<string, string> = {
      bookkeeping: "Bookkeeping",
      payroll: "Payroll",
      "payroll-tax": "Payroll Tax",
      "sales-tax": "Sales Tax",
      "tax-returns": "Tax Returns",
    };
    const key = clientModule[1];
    return {
      document: documentMap[key] ?? "Client",
      fields: uniqueFields(moduleFields[key] ?? DEFAULT_FIELDS),
      clientId,
      pagePath,
    };
  }

  if (clientId && /^\/clients\/[^/]+$/.test(pagePath)) {
    return {
      document: "Client profile",
      fields: uniqueFields(["Name", "Email", "Phone", "Status", "Category", "Tax deadline"]),
      clientId,
      pagePath,
    };
  }

  if (pagePath.startsWith("/tasks")) {
    return { document: "Tasks", fields: uniqueFields(["Title", "Assignee", "Due date", "Status", "Client"]), clientId, pagePath };
  }
  if (pagePath.startsWith("/workflow/deadlines")) {
    return {
      document: "Deadlines",
      fields: uniqueFields(["Due date", "Client", "Service", "Details", "Status"]),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/deadline-calendar")) {
    return {
      document: "Deadline Calendar",
      fields: uniqueFields(["Type", "Deadline", "Date", "Day", "Status"]),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/additional-work-log")) {
    return {
      document: "Additional Work Log",
      fields: uniqueFields([
        "Date",
        "Admin Name",
        "Client Name",
        "Description of Work",
        "Amount Paid by PTA",
        "Billing Status",
        "Invoice Status",
        "Invoice Amount (PTA)",
        "Remarks",
      ]),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/mail-tracking")) {
    return {
      document: "Mail Tracking System",
      fields: uniqueFields([
        "Mailing Date",
        "Client Name",
        "Company Name",
        "Document Type",
        "Description",
        "Tracking Number",
        "Receiving Date",
      ]),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/new-tax-tracker")) {
    return {
      document: "New Tax Tracker",
      fields: uniqueFields(TAX_TRACKER_COLUMNS.map((col) => col.label)),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/tax-tracker")) {
    return {
      document: "Old Tax Tracker",
      fields: uniqueFields(TAX_TRACKER_COLUMNS.map((col) => col.label)),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/franchise-tax-tracker")) {
    return {
      document: "Franchise Tax Tracker",
      fields: uniqueFields(FRANCHISE_TAX_TRACKER_COLUMNS.map((col) => col.label)),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/workflow/annual-report-tracker")) {
    return {
      document: "Annual Report Tracker",
      fields: uniqueFields(ANNUAL_REPORT_TRACKER_COLUMNS.map((col) => col.label)),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/business-essentials/client-charge-sheet")) {
    return { document: "Client Charge Sheet", fields: uniqueFields(["Client", "Charge", "Status", "Amount", "Notes"]), clientId, pagePath };
  }
  if (pagePath.startsWith("/business-essentials/budget-subscription")) {
    return { document: "Budget Subscription", fields: uniqueFields(["Client", "Plan", "Status", "Billing", "Amount"]), clientId, pagePath };
  }
  if (pagePath.startsWith("/business-essentials/state-business-registration")) {
    return {
      document: "State Business Registration",
      fields: uniqueFields([
        "State",
        "Agency / Department",
        "Form / Link",
        "Form Purpose",
        "Description / When Used",
        "Filing Method",
        "Filing Fee",
        "Mailing Address",
        "Processing Time",
        "Required Documents",
        "Notes",
      ]),
      clientId,
      pagePath,
    };
  }
  if (pagePath.startsWith("/pto-sheet")) {
    return { document: "PTO Sheet", fields: uniqueFields(["Staff", "Dates", "Hours", "Status", "Notes"]), clientId, pagePath };
  }
  if (pagePath.startsWith("/pto-request")) {
    return { document: "PTO Request", fields: uniqueFields(["Requester", "Dates", "Status", "Notes"]), clientId, pagePath };
  }
  if (pagePath.startsWith("/pto-holiday-calendar")) {
    return {
      document: "Holiday Calendar",
      fields: uniqueFields(["Holiday", "Date", "Day", "Status"]),
      clientId,
      pagePath,
    };
  }
  if (pagePath === "/chat") {
    return { document: "Chat", fields: uniqueFields(["Conversation", "Message", "Members"]), clientId, pagePath };
  }
  if (pagePath === "/notifications") {
    return { document: "Notifications", fields: uniqueFields(["Alert", "Deadline", "Status"]), clientId, pagePath };
  }
  if (pagePath === "/task-notifications") {
    return { document: "Task notification", fields: uniqueFields(["From", "Document", "Field", "Client", "Message"]), clientId, pagePath };
  }
  if (pagePath === "/activity-log") {
    return { document: "Activity Log", fields: uniqueFields(["User", "Action", "Module", "Record"]), clientId, pagePath };
  }
  if (pagePath === "/admin/users") {
    return { document: "Users", fields: uniqueFields(["Name", "Username", "Role", "Password"]), clientId, pagePath };
  }
  if (pagePath === "/admin/login-history") {
    return { document: "Login History", fields: uniqueFields(["User", "Login time", "Logout time", "IP address"]), clientId, pagePath };
  }

  return { document: "CRM", fields: uniqueFields(DEFAULT_FIELDS), clientId, pagePath };
}

export function formatTeamNotifyMessage(input: {
  senderName: string;
  documentLabel: string;
  clientName: string;
  messageLabel: string;
  pagePath?: string;
}) {
  const lines = [
    `From: ${input.senderName}`,
    `Document: ${input.documentLabel}`,
    `Client: ${input.clientName}`,
    `Message: ${input.messageLabel}`,
  ];
  if (input.pagePath) lines.push(`Open: ${input.pagePath}`);
  return lines.join("\n");
}

export function parseTeamNotifyMessage(message: string) {
  const lines = message.split("\n");
  const read = (label: string) => {
    const line = lines.find((item) => item.startsWith(`${label}: `));
    return line ? line.slice(label.length + 2).trim() : "";
  };
  return {
    senderName: read("From") || "A teammate",
    documentLabel: read("Document") || "CRM",
    clientName: read("Client") || "Not specified",
    pagePath: read("Open") || null,
  };
}

export function notifyTeamUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(TEAM_NOTIFY_UPDATED_EVENT));
}

export function isTeamNotifyRecord(item: { type?: string | null }) {
  return item.type === TEAM_NOTIFY_TYPE;
}
