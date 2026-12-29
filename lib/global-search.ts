import { TASK_VIEWS } from "@/lib/task-views";

export type NavSearchEntry = {
  id: string;
  title: string;
  section: string;
  href: string;
  keywords: string[];
  adminOnly?: boolean;
  managerOnly?: boolean;
  requiresAssign?: boolean;
};

const CLIENT_PAGES: NavSearchEntry[] = [
  {
    id: "clients-all",
    title: "All Clients",
    section: "Clients",
    href: "/clients",
    keywords: ["clients", "customer", "directory"],
  },
  {
    id: "clients-add",
    title: "Add New Client",
    section: "Clients",
    href: "/clients/new",
    keywords: ["add client", "new client", "create client"],
  },
  {
    id: "clients-business",
    title: "Business Clients",
    section: "Clients",
    href: "/clients/business",
    keywords: ["business", "company", "corporate"],
  },
  {
    id: "clients-individual",
    title: "Individual Clients",
    section: "Clients",
    href: "/clients/individual",
    keywords: ["individual", "personal"],
  },
  {
    id: "clients-diza",
    title: "Diza Clients",
    section: "Clients",
    href: "/clients/diza",
    keywords: ["diza"],
  },
  {
    id: "clients-diza-bookkeeping",
    title: "Diza Bookkeeping",
    section: "Clients",
    href: "/clients/diza/bookkeeping",
    keywords: ["diza", "bookkeeping", "books", "bk"],
  },
];

const WORKFLOW_PAGES: NavSearchEntry[] = [
  {
    id: "workflow-deadlines",
    title: "Deadlines",
    section: "Work Flow",
    href: "/workflow/deadlines",
    keywords: [
      "workflow",
      "work flow",
      "deadline",
      "deadlines",
      "due date",
      "due dates",
      "overdue",
    ],
  },
  {
    id: "workflow-deadline-calendar",
    title: "Deadline Calendar",
    section: "Work Flow",
    href: "/workflow/deadline-calendar",
    keywords: [
      "workflow",
      "work flow",
      "deadline calendar",
      "calendar",
      "1040",
      "941",
      "940",
      "estimated tax",
      "payroll",
      "sales tax",
      "franchise tax",
    ],
  },
  {
    id: "workflow-work-log",
    title: "Additional Work Log",
    section: "Work Flow",
    href: "/workflow/additional-work-log",
    managerOnly: true,
    keywords: [
      "workflow",
      "work flow",
      "worklog",
      "work log",
      "additional",
      "admin name",
      "billing",
      "invoice",
    ],
  },
  {
    id: "workflow-mail",
    title: "Mail Tracking System",
    section: "Work Flow",
    href: "/workflow/mail-tracking",
    managerOnly: true,
    keywords: ["workflow", "work flow", "mail", "tracking", "post", "correspondence"],
  },
  {
    id: "workflow-tax-tracker",
    title: "Old Tax Tracker",
    section: "Work Flow",
    href: "/workflow/tax-tracker",
    managerOnly: true,
    keywords: ["workflow", "work flow", "tax", "tracker", "tax tracker", "old tax tracker", "deadlines"],
  },
  {
    id: "workflow-new-tax-tracker",
    title: "New Tax Tracker",
    section: "Work Flow",
    href: "/workflow/new-tax-tracker",
    managerOnly: true,
    keywords: ["workflow", "work flow", "tax", "tracker", "new tax tracker", "deadlines"],
  },
  {
    id: "workflow-franchise-tax-tracker",
    title: "Franchise Tax Tracker",
    section: "Work Flow",
    href: "/workflow/franchise-tax-tracker",
    managerOnly: true,
    keywords: [
      "workflow",
      "work flow",
      "franchise",
      "franchise tax",
      "tax tracker",
      "franchise tax tracker",
    ],
  },
  {
    id: "workflow-annual-report-tracker",
    title: "Annual Report Tracker",
    section: "Work Flow",
    href: "/workflow/annual-report-tracker",
    managerOnly: true,
    keywords: [
      "workflow",
      "work flow",
      "annual report",
      "annual report tracker",
      "company annual report",
      "sos",
      "secretary of state",
    ],
  },
];

const PTO_PAGES: NavSearchEntry[] = [
  {
    id: "pto-sheet",
    title: "PTO Sheet",
    section: "PTO",
    href: "/pto-sheet",
    keywords: ["pto", "paid time off", "leave", "vacation", "time off", "sheet"],
  },
  {
    id: "pto-request",
    title: "PTO Request",
    section: "PTO",
    href: "/pto-request",
    keywords: ["pto", "request", "registration", "approval", "approvals", "review"],
    managerOnly: true,
  },
  {
    id: "pto-holiday-calendar",
    title: "Holiday Calendar",
    section: "PTO",
    href: "/pto-holiday-calendar",
    keywords: [
      "pto",
      "holiday",
      "holidays",
      "calendar",
      "office closed",
      "federal holiday",
      "leave calendar",
    ],
  },
];

const BUSINESS_ESSENTIALS_PAGES: NavSearchEntry[] = [
  {
    id: "be-client-charge-sheet",
    title: "Client Charge Sheet",
    section: "Business Essentials",
    href: "/business-essentials/client-charge-sheet",
    managerOnly: true,
    keywords: ["business essentials", "charge sheet", "client charge", "billing", "charges"],
  },
  {
    id: "be-budget-subscription",
    title: "Budget Subscription",
    section: "Business Essentials",
    href: "/business-essentials/budget-subscription",
    managerOnly: true,
    keywords: ["business essentials", "budget", "subscription", "plan", "marketing"],
  },
  {
    id: "be-state-business-registration",
    title: "State Business Registration",
    section: "Business Essentials",
    href: "/business-essentials/state-business-registration",
    managerOnly: true,
    keywords: [
      "business essentials",
      "state",
      "registration",
      "business registration",
      "state business",
      "agency",
      "filing",
      "form purpose",
      "sos",
    ],
  },
];

const CLIENT_SERVICE_PAGES: NavSearchEntry[] = [
  {
    id: "service-bookkeeping",
    title: "Bookkeeping",
    section: "Client Services",
    href: "/clients",
    keywords: ["bookkeeping", "client bookkeeping", "books", "bk", "calendar"],
  },
  {
    id: "service-sales-tax",
    title: "Sales Tax",
    section: "Client Services",
    href: "/clients",
    keywords: ["sales tax", "client sales tax", "st1", "village tax"],
  },
  {
    id: "service-payroll",
    title: "Payroll",
    section: "Client Services",
    href: "/clients",
    keywords: ["payroll", "pay schedule", "wages"],
  },
  {
    id: "service-payroll-tax",
    title: "Payroll Tax",
    section: "Client Services",
    href: "/clients",
    keywords: ["payroll tax", "withholding", "941", "944", "943"],
  },
  {
    id: "service-tax-returns",
    title: "Tax Returns",
    section: "Client Services",
    href: "/clients",
    keywords: ["tax returns", "filing", "returns"],
  },
];

export const NAV_SEARCH_ENTRIES: NavSearchEntry[] = [
  {
    id: "dashboard",
    title: "Dashboard",
    section: "Home",
    href: "/",
    keywords: ["home", "overview", "main", "dashboard"],
  },
  ...CLIENT_PAGES,
  ...BUSINESS_ESSENTIALS_PAGES,
  ...TASK_VIEWS.map((view) => ({
    id: `tasks-${view.value}`,
    title: view.label,
    section: "Tasks",
    href: view.href,
    keywords: ["tasks", "task", view.value, view.label.toLowerCase()],
    requiresAssign: view.value === "assign",
    managerOnly: view.value === "mine",
  })),
  ...WORKFLOW_PAGES,
  ...PTO_PAGES,
  {
    id: "chat",
    title: "Chat",
    section: "System",
    href: "/chat",
    keywords: ["chat", "message", "messages", "dm", "group", "whatsapp", "conversation"],
  },
  {
    id: "notifications",
    title: "Notifications",
    section: "System",
    href: "/notifications",
    keywords: ["notifications", "alerts", "deadlines", "reminders"],
  },
  {
    id: "task-notifications",
    title: "Task notification",
    section: "System",
    href: "/task-notifications",
    keywords: ["task notification", "notify team", "team notify", "alerts", "review"],
  },
  {
    id: "activity-log",
    title: "Activity Log",
    section: "System",
    href: "/activity-log",
    keywords: ["activity", "audit", "log", "history", "actions"],
    managerOnly: true,
  },
  ...CLIENT_SERVICE_PAGES,
  {
    id: "admin-users",
    title: "Users",
    section: "Admin",
    href: "/admin/users",
    keywords: ["admin", "users", "user management", "roles", "password"],
    adminOnly: true,
  },
  {
    id: "admin-login-history",
    title: "Login History",
    section: "Admin",
    href: "/admin/login-history",
    keywords: ["admin", "login", "logout", "sessions", "history", "ip"],
    adminOnly: true,
  },
];

type SearchNavOptions = {
  isAdmin: boolean;
  canAssign: boolean;
  canAccessManagerPages?: boolean;
  canAccessHref?: (href: string) => boolean;
  limit?: number;
};

function scoreEntry(entry: NavSearchEntry, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const title = entry.title.toLowerCase();
  const section = entry.section.toLowerCase();
  const path = `${section} ${title}`;
  const keywords = entry.keywords.map((k) => k.toLowerCase());
  const haystack = [title, section, path, ...keywords].join(" ");

  if (title === q) return 100;
  if (section === q) return 95;
  if (title.startsWith(q)) return 85;
  if (section.startsWith(q)) return 80;
  if (path.includes(q)) return 75;
  if (title.includes(q)) return 70;
  if (section.includes(q)) return 65;
  if (keywords.some((k) => k === q || k.startsWith(q))) return 60;
  if (keywords.some((k) => k.includes(q))) return 55;
  if (haystack.includes(q)) return 50;

  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1 && words.every((word) => haystack.includes(word))) {
    return 45;
  }

  return 0;
}

export function searchNavigation(
  query: string,
  {
    isAdmin,
    canAssign,
    canAccessManagerPages = false,
    canAccessHref,
    limit = 8,
  }: SearchNavOptions,
) {
  const q = query.trim();
  if (!q) return [];

  return NAV_SEARCH_ENTRIES.filter((entry) => {
    if (entry.adminOnly && !isAdmin) return false;
    if (entry.managerOnly) {
      if (canAccessHref) {
        if (!canAccessHref(entry.href)) return false;
      } else if (!canAccessManagerPages) {
        return false;
      }
    }
    if (entry.requiresAssign && !canAssign) return false;
    return scoreEntry(entry, q) > 0;
  })
    .map((entry) => ({ entry, score: scoreEntry(entry, q) }))
    .sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title))
    .slice(0, limit)
    .map(({ entry }) => entry);
}
