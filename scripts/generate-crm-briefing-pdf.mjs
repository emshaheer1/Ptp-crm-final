import { createRequire } from "module";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const { jsPDF } = require("jspdf");
const autoTable = require("jspdf-autotable").default;

const GREEN = [27, 94, 32];
const INK = [30, 41, 38];
const MUTED = [90, 100, 96];
const RULE = [220, 226, 220];

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(__dirname, "..", "CRM-Client-Briefing.pdf");

const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
const pageW = doc.internal.pageSize.getWidth();
const pageH = doc.internal.pageSize.getHeight();
const left = 16;
const right = pageW - 16;
const maxW = right - left;
let y = 20;

function addFooter() {
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.3);
    doc.line(left, pageH - 12, right, pageH - 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text("Premium Tax Planners CRM — Product Briefing", left, pageH - 7);
    doc.text(`${i} / ${pages}`, right, pageH - 7, { align: "right" });
  }
}

function ensure(space = 16) {
  if (y + space > pageH - 18) {
    doc.addPage();
    y = 18;
  }
}

function h1(text) {
  ensure(16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...GREEN);
  doc.text(text, left, y);
  y += 3;
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.5);
  doc.line(left, y, left + 42, y);
  y += 7;
}

function h2(text) {
  ensure(12);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...INK);
  doc.text(text, left, y);
  y += 6;
}

function para(text) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  const lines = doc.splitTextToSize(text, maxW);
  ensure(lines.length * 4.4 + 4);
  doc.text(lines, left, y);
  y += lines.length * 4.4 + 3;
}

function bullets(items) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...INK);
  for (const item of items) {
    const lines = doc.splitTextToSize(item, maxW - 6);
    ensure(lines.length * 4.4 + 2);
    doc.setFillColor(...GREEN);
    doc.circle(left + 1.4, y - 1.1, 0.7, "F");
    doc.text(lines, left + 5, y);
    y += lines.length * 4.4 + 1.4;
  }
  y += 2;
}

function table(head, body) {
  ensure(24);
  autoTable(doc, {
    startY: y,
    head: [head],
    body,
    margin: { left, right: 16, bottom: 16 },
    styles: {
      font: "helvetica",
      fontSize: 8.2,
      cellPadding: 2.1,
      overflow: "linebreak",
      textColor: INK,
      valign: "top",
    },
    headStyles: {
      fillColor: GREEN,
      textColor: 255,
      fontStyle: "bold",
      fontSize: 8.2,
    },
    alternateRowStyles: { fillColor: [247, 250, 247] },
    theme: "striped",
  });
  y = doc.lastAutoTable.finalY + 8;
}

doc.setFillColor(...GREEN);
doc.rect(0, 0, pageW, 46, "F");
doc.setTextColor(255, 255, 255);
doc.setFont("helvetica", "bold");
doc.setFontSize(20);
doc.text("Premium Tax Planners CRM", left, 20);
doc.setFont("helvetica", "normal");
doc.setFontSize(12);
doc.text("Complete product briefing for the client", left, 29);
doc.setFontSize(9);
doc.text(
  `Prepared ${new Date().toLocaleDateString("en-US", { dateStyle: "long" })}  ·  Confidential — staff application inventory`,
  left,
  38,
);

y = 58;

para(
  "This is a private accounting-practice CRM for Premium Tax Planners staff. It is not a public client portal. Staff sign in with a username and password. All data lives in your own PostgreSQL database. There are no third-party CRM or accounting integrations (no QuickBooks, no email vendor, no SMS).",
);

h1("1. Headline numbers");
table(
  ["Item", "Count", "Notes"],
  [
    ["Unique pages", "33", "Every page.tsx route in the app"],
    ["Staff screens", "37", "33 pages + 4 extra Task views on /tasks"],
    ["Per-client pages", "Up to 6", "1 profile + 5 services, if all services are enabled"],
    ["API route files", "56", "About 130 HTTP actions (GET / POST / PATCH / DELETE / PUT)"],
    ["User roles", "3", "Admin, Manager, Employee"],
    ["Database tables", "~35", "Plus about 18 status and type enums"],
  ],
);

h1("2. Who can see what");
para(
  "Everyone who is signed in can use Dashboard, Clients, most Task views, Chat, Notifications, Task notifications, and the PTO Sheet.",
);
h2("Admin and Manager only");
bullets([
  "All Work Flow pages",
  "All Business Essentials pages",
  "PTO Request (approve / deny)",
  "My Task view",
  "Create and manage chat groups",
  "Clear-all on lists (PIN-protected)",
]);
h2("Admin only");
bullets(["Activity Log", "Users", "Login History"]);

h1("3. Every page");
h2("Sign-in and home (2)");
table(
  ["Path", "Page", "What it does"],
  [
    ["/login", "Login", "Username and password sign-in"],
    [
      "/",
      "Dashboard",
      "Task counts, upcoming deadlines, recent clients, chats, and notifications",
    ],
  ],
);

h2("Clients — lists and create (6)");
table(
  ["Path", "Page", "What it does"],
  [
    ["/clients", "All Clients", "Full directory: search, filter, row edit/delete, confidential PIN"],
    [
      "/clients/new",
      "Add New Client",
      "Create Individual or Business only. Diza cannot be created here.",
    ],
    ["/clients/business", "Business Clients", "Business clients only"],
    ["/clients/individual", "Individual Clients", "Individual clients only"],
    ["/clients/diza", "Diza Clients", "Diza clients only"],
    [
      "/clients/diza/bookkeeping",
      "Diza Bookkeeping",
      "Shared firm-wide Diza task grid (not per-client)",
    ],
  ],
);

h2("Clients — profile and services (6 dynamic)");
table(
  ["Path", "Page", "What it does"],
  [
    [
      "/clients/[id]",
      "Client profile",
      "Contact details, extras, Edit client, service tiles",
    ],
    [
      "/clients/[id]/bookkeeping",
      "Bookkeeping",
      "Calendar + monthly records. Diza clients go to the shared Diza page.",
    ],
    ["/clients/[id]/sales-tax", "Sales Tax", "Schedules, tax amounts, PDF export"],
    ["/clients/[id]/payroll", "Payroll", "Pay schedules and status"],
    ["/clients/[id]/payroll-tax", "Payroll Tax", "Withholding and filings"],
    [
      "/clients/[id]/tax-returns",
      "Tax Returns",
      "Per-client New Tax Tracker workspace",
    ],
  ],
);
para(
  "Old URLs /clients/records and /clients/[id]/records redirect to All Clients or the profile. There is no standalone Records page.",
);

h2("Tasks — 1 page, 5 views");
table(
  ["Path", "View", "Who"],
  [
    ["/tasks?view=assign", "Assign Task", "All signed-in staff"],
    ["/tasks?view=all", "All Task Assigned", "All signed-in staff (PDF export)"],
    ["/tasks?view=mine", "My Task", "Admin and Manager (employees are sent to All)"],
    ["/tasks?view=completed", "Completed Task", "All signed-in staff"],
    ["/tasks?view=pending", "Pending Task", "All signed-in staff"],
  ],
);

h2("Work Flow — Admin / Manager (7)");
table(
  ["Path", "Page", "What it does"],
  [
    [
      "/workflow/deadlines",
      "Deadlines",
      "Firm-wide due dates from bookkeeping, sales tax, payroll, payroll tax, tax deadlines, annual reports, and tasks. Overdue / Due soon / Upcoming from the due date. Work status Pending or Completed.",
    ],
    [
      "/workflow/additional-work-log",
      "Additional Work Log",
      "Extra billable work, billing and invoice, PDF",
    ],
    ["/workflow/mail-tracking", "Mail Tracking", "Outbound mail and tracking numbers"],
    ["/workflow/tax-tracker", "Old Tax Tracker", "Legacy tax-prep spreadsheet"],
    ["/workflow/new-tax-tracker", "New Tax Tracker", "Current tax-prep spreadsheet"],
    ["/workflow/franchise-tax-tracker", "Franchise Tax Tracker", "Franchise tax filings"],
    [
      "/workflow/annual-report-tracker",
      "Annual Report Tracker",
      "Annual reports and due dates",
    ],
  ],
);

h2("Business Essentials — Admin / Manager (3)");
table(
  ["Path", "Page", "Status"],
  [
    [
      "/business-essentials/client-charge-sheet",
      "Client Charge Sheet",
      "Live — service pricing reference",
    ],
    [
      "/business-essentials/budget-subscription",
      "Budget Subscription",
      "Live — software subscriptions and marketing budget on one page",
    ],
    [
      "/business-essentials/state-business-registration",
      "State Business Registration",
      "Coming Soon — placeholder only",
    ],
  ],
);

h2("Team, HR, and admin (8)");
table(
  ["Path", "Page", "What it does"],
  [
    ["/chat", "Chat", "Direct messages and groups: reply, forward, pin, delete, presence"],
    ["/notifications", "Notifications", "Automated deadline, task, and PTO alerts"],
    ["/task-notifications", "Task notification", "Inbox for Notify Team messages"],
    ["/pto-sheet", "PTO Sheet", "Staff PTO blocks and hours (employees see their own)"],
    ["/pto-request", "PTO Request", "Approve or deny PTO (Admin / Manager)"],
    ["/activity-log", "Activity Log", "Audit trail (Admin)"],
    ["/admin/users", "Users", "Create and edit users and roles (Admin)"],
    ["/admin/login-history", "Login History", "Login, logout, and IP (Admin)"],
  ],
);
para(
  "Also in the product, but not separate pages: top-bar Global Search, Notify Team compose button, notifications bell, and the user menu.",
);

h1("4. What each module does");
h2("Clients");
bullets([
  "Three types: Individual, Business, Diza",
  "Status: Active, Inactive, Prospect",
  "Create Individual or Business with name, email, phone, company (business), status, which services they get, and optional address / FEIN / file number",
  "Edit the same fields later from the profile with Edit client",
  "Removing a service hides that tile and blocks that URL; existing records stay in the database",
  "Encrypted confidential notes, unlocked with a PIN",
  "Custom columns can be added on many tables",
]);

h2("Per-client services (only those enabled on that client)");
bullets([
  "Bookkeeping: month calendar and records",
  "Sales Tax: IL / local line items (ST-1, village, F&B, restaurant, soft drink)",
  "Payroll: schedule and status",
  "Payroll Tax: IL withholding, federal 941 / 944 / 943, withdrawal dates",
  "Tax Returns: year, return type, filing status",
]);
para(
  "Diza is a special shared bookkeeping checklist (serial-numbered tasks, owners, monthly Pending / In Progress / Completed). It is not created from Add New Client.",
);

h2("Work Flow");
para(
  "The firm’s spreadsheet layer: one Deadlines calendar plus tax, franchise, annual-report, mail, and extra-work trackers.",
);

h2("Team");
bullets([
  "Assign tasks to staff, linked to a client",
  "In-app chat",
  "Notify Team: pick a document or field and send a preset (Review, Urgent, and similar)",
  "Automatic deadline alerts in stages: coming up, due soon, 1 day left, due today, overdue",
  "PTO hours plus request and approve",
]);

h2("Firm operations");
bullets([
  "Charge sheet — what you charge for services",
  "Software and marketing budget renewals (those renewals also feed notifications)",
  "State Business Registration is not built yet",
]);

h1("5. APIs — 56 route files");
para(
  "These power the pages. A client usually does not need every path. This is the full backend surface. Typical table pattern: GET list, POST create, PATCH update, DELETE remove. Destructive “clear all” actions need Admin or Manager plus a PIN.",
);

h2("Auth and app start (3)");
table(
  ["Path", "Purpose"],
  [
    ["/api/auth/[...nextauth]", "Sign-in and session"],
    ["/api/auth/logout", "Sign-out"],
    ["/api/bootstrap", "First-load payload for the signed-in user"],
  ],
);

h2("Clients (10)");
table(
  ["Path", "Purpose"],
  [
    ["/api/clients", "List / create"],
    ["/api/clients/[clientId]", "Get / edit / delete"],
    ["/api/clients/[clientId]/bookkeeping", "Per-client bookkeeping entries"],
    ["/api/clients/[clientId]/sales-tax", "Per-client sales tax"],
    ["/api/clients/[clientId]/payroll", "Per-client payroll"],
    ["/api/clients/[clientId]/payroll-tax", "Per-client payroll tax"],
    ["/api/clients/[clientId]/tax-returns", "Per-client tax returns"],
    ["/api/clients/[clientId]/confidential", "PIN unlock / update confidential data"],
    ["/api/clients/[clientId]/records", "Legacy generic records (no page; URLs redirect)"],
    ["/api/clients/diza/bookkeeping", "Shared Diza bookkeeping grid"],
  ],
);

h2("Shared bookkeeping and sales tax (3)");
table(
  ["Path", "Purpose"],
  [
    ["/api/bookkeeping/records", "Bookkeeping records table"],
    ["/api/bookkeeping/calendar", "Month completion marks"],
    ["/api/sales-tax/records", "Sales tax records table"],
  ],
);

h2("Work Flow (7)");
table(
  ["Path", "Purpose"],
  [
    ["/api/workflow/deadlines", "Firm deadline calendar"],
    ["/api/workflow/deadlines/work-status", "Mark a deadline Pending or Completed"],
    ["/api/workflow/tax-tracker", "Old and New tax tracker"],
    ["/api/workflow/franchise-tax-tracker", "Franchise tax tracker"],
    ["/api/workflow/annual-report-tracker", "Annual report tracker"],
    ["/api/workflow/mail-tracking", "Mail tracking"],
    ["/api/workflow/additional-work-log", "Additional work log"],
  ],
);

h2("Business Essentials (3)");
table(
  ["Path", "Purpose"],
  [
    ["/api/business-essentials/client-charge-sheet", "Client charge sheet"],
    ["/api/business-essentials/budget-subscription", "Software subscriptions"],
    [
      "/api/business-essentials/marketing-budget",
      "Marketing budget (used on the Budget Subscription page)",
    ],
  ],
);

h2("Tasks, notifications, and chat (13)");
table(
  ["Path", "Purpose"],
  [
    ["/api/tasks", "List / create / update / clear tasks"],
    ["/api/tasks/page-data", "Tasks page bundle"],
    ["/api/notifications", "Personal notifications"],
    ["/api/notifications/unread-count", "Unread notification count"],
    ["/api/notify-team", "Send and list Notify Team messages"],
    ["/api/notify-team/recipients", "Colleague list for Notify Team"],
    ["/api/notify-team/unread-count", "Unread Notify Team count"],
    ["/api/chat/conversations", "List / start conversations"],
    ["/api/chat/conversations/[id]/messages", "Fetch / send messages"],
    ["/api/chat/conversations/[id]/members", "Add group members"],
    ["/api/chat/messages/[id]", "Pin or delete a message"],
    ["/api/chat/users", "Users for starting chats"],
    ["/api/chat/presence", "Online heartbeat"],
    ["/api/chat/unread-count", "Unread chat count"],
  ],
);

h2("PTO (6)");
table(
  ["Path", "Purpose"],
  [
    ["/api/pto-sheet", "Staff blocks and entries"],
    ["/api/pto-sheet/block", "Create / edit / delete staff blocks"],
    ["/api/pto-sheet/entry", "Create / edit / delete PTO entries"],
    ["/api/pto-sheet/register", "Submit a PTO request"],
    ["/api/pto-sheet/requests", "List or clear PTO requests"],
    ["/api/pto-sheet/request/[id]", "Get / approve / deny one request"],
    ["/api/pto-sheet/requests/pending-count", "Pending request badge count"],
  ],
);

h2("Admin and utilities (11)");
table(
  ["Path", "Purpose"],
  [
    ["/api/users", "Admin user create / edit"],
    ["/api/login-history", "Login sessions"],
    ["/api/activity-log", "Audit trail"],
    ["/api/activity-log/unread-count", "Unread activity count"],
    ["/api/dashboard/overview", "Dashboard stats"],
    ["/api/tax-deadlines", "Client tax deadlines"],
    ["/api/custom-table-fields", "Custom column definitions"],
    ["/api/custom-table-fields/values", "Custom cell values"],
    ["/api/clear-pin", "Confirm PIN before bulk-clear"],
  ],
);

h1("6. Data stored");
table(
  ["Area", "What is stored"],
  [
    [
      "People and security",
      "Users, roles, login sessions (IP, login/logout), activity log, encrypted confidential notes",
    ],
    [
      "Clients",
      "Name, company, email, phone, type, status, enabled services, address, FEIN, file number, extras",
    ],
    [
      "Client work",
      "Bookkeeping, sales tax, payroll, payroll tax, tax returns, tax deadlines, Diza tasks and monthly status",
    ],
    [
      "Firm trackers",
      "Old/new tax tracker, franchise tax, annual reports, additional work log, mail tracking",
    ],
    ["Team", "Tasks, notifications, deadline work-status, chat conversations and messages"],
    ["PTO", "Staff hour blocks, entries, approve/deny requests"],
    ["Firm money", "Client charge sheet, software subscriptions, marketing budget"],
    ["Extensibility", "Custom table columns and cell values on many modules"],
  ],
);

h1("7. What it is built on");
bullets([
  "Next.js 15, React 19, TypeScript",
  "Auth.js (credentials, JWT session)",
  "Prisma and PostgreSQL",
  "Tailwind CSS and Radix UI",
  "PDF export (jsPDF)",
  "Docker Compose option for Postgres",
]);

h1("8. Honest gaps");
bullets([
  "State Business Registration is Coming Soon",
  "There is no client-facing portal — clients do not log in",
  "No email, SMS, or QuickBooks integrations",
  "The generic Client Records page was removed (the API still exists; old URLs redirect)",
  "Add New Client cannot create a new Diza client. Diza is a special existing category with a shared bookkeeping grid",
]);

para(
  "This document is a product inventory of the current CRM. It is intended for client conversations about what the system includes today.",
);

addFooter();

const buffer = Buffer.from(doc.output("arraybuffer"));
fs.writeFileSync(outPath, buffer);
console.log(`Wrote ${outPath} (${buffer.length} bytes)`);
