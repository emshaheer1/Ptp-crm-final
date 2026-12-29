import { ClientCategory } from "@prisma/client";
import { ACTIVITY_LOG_PAGE_SIZE } from "@/lib/activity-log-display";
import { dizaBrandFromCompany } from "@/lib/diza-brand";
import { dizaSharedCacheKey } from "@/lib/diza-shared";
import { NOTIFICATIONS_LIST_CACHE_KEY } from "@/lib/notification-events";
import { isPageCacheFresh, writePageCache } from "@/lib/page-cache";
import { DEFAULT_HOLIDAY_YEAR, holidayCalendarCacheKey } from "@/lib/holidays";
import { DEFAULT_PTO_YEAR, ptoRequestsCacheKey, ptoSheetCacheKey } from "@/lib/pto-sheet";
import {
  defaultDizaBookkeepingMonth,
  defaultDizaBookkeepingYear,
  dizaBookkeepingCacheKey,
} from "@/lib/diza-bookkeeping";
import { TEAM_NOTIFY_CACHE_KEY } from "@/lib/notify-team";
import {
  DEFAULT_DEADLINE_YEAR,
  DEFAULT_NEW_TAX_TRACKER_YEAR,
  DEFAULT_TAX_TRACKER_YEAR,
  DEFAULT_WORKFLOW_YEAR,
  annualReportTrackerCacheKey,
  deadlineCacheKey,
  franchiseTaxTrackerCacheKey,
  taxTrackerCacheKey,
  taxTrackerClientCacheKey,
  workLogCacheKey,
} from "@/lib/workflow-years";
import { deadlineCalendarCacheKey } from "@/lib/deadline-calendar";
import { STATE_BUSINESS_REGISTRATION_CACHE_KEY } from "@/lib/state-business-registration";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";

const inflight = new Map<string, Promise<void>>();

function prefetchJson(cacheKey: string, url: string) {
  // Fresh cache — nothing to do.
  if (isPageCacheFresh(cacheKey)) return;

  // Deduplicate concurrent prefetches for the same key.
  const existing = inflight.get(cacheKey);
  if (existing) return;

  const request = fetch(url, { credentials: "same-origin", cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (data !== null) writePageCache(cacheKey, data);
    })
    .catch(() => {})
    .finally(() => {
      inflight.delete(cacheKey);
    });

  inflight.set(cacheKey, request);
}

export function prefetchClients(category?: ClientCategory) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  const query = params.toString();
  const cacheKey = clientsPageCacheKey(category);
  prefetchJson(cacheKey, `/api/clients${query ? `?${query}` : ""}`);
}

export function prefetchTasksPage() {
  prefetchJson("tasks:page:v2", "/api/tasks/page-data");
}

export function prefetchNotifications() {
  prefetchJson(NOTIFICATIONS_LIST_CACHE_KEY, "/api/notifications");
}

export function prefetchTeamNotifications() {
  prefetchJson(TEAM_NOTIFY_CACHE_KEY, "/api/notify-team");
}

export function prefetchActivityLog() {
  prefetchJson(
    "activity-log:list",
    `/api/activity-log?page=1&limit=${ACTIVITY_LOG_PAGE_SIZE}`,
  );
}

export function prefetchDashboard() {
  prefetchJson("dashboard:overview:v17", "/api/dashboard/overview");
}

export function prefetchDizaBookkeeping() {
  const year = defaultDizaBookkeepingYear();
  const month = defaultDizaBookkeepingMonth();
  prefetchJson(
    dizaBookkeepingCacheKey(year, month),
    `/api/clients/diza/bookkeeping?year=${year}&month=${month}`,
  );
}

export function prefetchWorkflow(href: string) {
  const year = DEFAULT_WORKFLOW_YEAR;
  if (href.startsWith("/workflow/deadline-calendar")) {
    prefetchJson(
      deadlineCalendarCacheKey(DEFAULT_DEADLINE_YEAR),
      `/api/workflow/deadline-calendar?year=${DEFAULT_DEADLINE_YEAR}`,
    );
    return;
  }
  if (href.startsWith("/workflow/deadlines")) {
    prefetchJson(
      deadlineCacheKey(DEFAULT_DEADLINE_YEAR),
      `/api/workflow/deadlines?year=${DEFAULT_DEADLINE_YEAR}`,
    );
    return;
  }
  if (href.startsWith("/workflow/additional-work-log")) {
    prefetchJson(workLogCacheKey(year), `/api/workflow/additional-work-log?year=${year}`);
    return;
  }
  if (href.startsWith("/workflow/new-tax-tracker")) {
    prefetchJson(
      taxTrackerCacheKey(DEFAULT_NEW_TAX_TRACKER_YEAR, "NEW"),
      `/api/workflow/tax-tracker?year=${DEFAULT_NEW_TAX_TRACKER_YEAR}&kind=NEW`,
    );
    return;
  }
  if (href.startsWith("/workflow/tax-tracker")) {
    prefetchJson(
      taxTrackerCacheKey(DEFAULT_TAX_TRACKER_YEAR, "OLD"),
      `/api/workflow/tax-tracker?year=${DEFAULT_TAX_TRACKER_YEAR}&kind=OLD`,
    );
    return;
  }
  if (href.startsWith("/workflow/franchise-tax-tracker")) {
    prefetchJson(
      franchiseTaxTrackerCacheKey(year),
      `/api/workflow/franchise-tax-tracker?year=${year}`
    );
    return;
  }
  if (href.startsWith("/workflow/annual-report-tracker")) {
    prefetchJson(
      annualReportTrackerCacheKey(year),
      `/api/workflow/annual-report-tracker?year=${year}`,
    );
    return;
  }
  if (href.startsWith("/workflow/mail-tracking")) {
    prefetchJson("workflow:mail-tracking", "/api/workflow/mail-tracking");
  }
}

export function prefetchAdminUsers() {
  prefetchJson("admin:users", "/api/users");
}

export function prefetchLoginHistory() {
  prefetchJson("admin:login-history", "/api/login-history");
}

export function prefetchPtoSheet() {
  prefetchJson(
    ptoSheetCacheKey(DEFAULT_PTO_YEAR),
    `/api/pto-sheet?year=${DEFAULT_PTO_YEAR}`
  );
}

export function prefetchPtoRequests() {
  prefetchJson(
    ptoRequestsCacheKey(DEFAULT_PTO_YEAR, "ALL"),
    `/api/pto-sheet/requests?year=${DEFAULT_PTO_YEAR}`
  );
}

export function prefetchHolidayCalendar() {
  prefetchJson(
    holidayCalendarCacheKey(DEFAULT_HOLIDAY_YEAR),
    `/api/pto-sheet/holidays?year=${DEFAULT_HOLIDAY_YEAR}`
  );
}

/** Prefetch JSON for a client service module before navigation. */
export function prefetchClientModule(
  clientId: string,
  module: string,
  category?: string,
  companyName?: string,
) {
  const dizaBrand = category === "DIZA" ? dizaBrandFromCompany(companyName) : null;
  if (module === "bookkeeping" && category === "DIZA") {
    prefetchDizaBookkeeping();
    return;
  }
  if (module === "bookkeeping") {
    const year = new Date().getFullYear();
    prefetchJson(
      `bookkeeping:records:${clientId}`,
      `/api/bookkeeping/records?clientId=${clientId}`
    );
    prefetchJson(
      `bookkeeping:calendar:${year}:${clientId}`,
      `/api/bookkeeping/calendar?year=${year}&clientId=${clientId}`
    );
    return;
  }
  if (module === "sales-tax") {
    prefetchJson(
      dizaBrand ? dizaSharedCacheKey("sales-tax", dizaBrand) : `sales-tax:records:${clientId}`,
      `/api/sales-tax/records?clientId=${clientId}`
    );
    return;
  }
  if (module === "tax-returns") {
    prefetchJson(
      dizaBrand
        ? dizaSharedCacheKey("tax-returns", dizaBrand, DEFAULT_NEW_TAX_TRACKER_YEAR)
        : taxTrackerClientCacheKey(clientId, DEFAULT_NEW_TAX_TRACKER_YEAR),
      `/api/clients/${clientId}/tax-returns?year=${DEFAULT_NEW_TAX_TRACKER_YEAR}`,
    );
    return;
  }
  const key =
    dizaBrand && module === "payroll"
      ? dizaSharedCacheKey("payroll", dizaBrand)
      : dizaBrand && module === "payroll-tax"
        ? dizaSharedCacheKey("payroll-tax", dizaBrand)
        : `clients:${clientId}:${module}`;
  prefetchJson(key, `/api/clients/${clientId}/${module}`);
}

export function prefetchClientChargeSheet() {
  prefetchJson(
    "business-essentials:client-charge-sheet",
    "/api/business-essentials/client-charge-sheet"
  );
}

export function prefetchStateBusinessRegistration() {
  prefetchJson(
    STATE_BUSINESS_REGISTRATION_CACHE_KEY,
    "/api/business-essentials/state-business-registration",
  );
}

export function prefetchBudgetSubscription() {
  prefetchJson(
    "business-essentials:budget-subscription",
    "/api/business-essentials/budget-subscription"
  );
  prefetchJson(
    "business-essentials:marketing-budget",
    "/api/business-essentials/marketing-budget"
  );
}

/** Prefetch only the given sidebar/route href (never the whole app). */
export function prefetchRouteData(href: string) {
  if (href.startsWith("/my-work/to-do")) {
    prefetchJson("my-work:todos", "/api/my-work/todos");
    prefetchJson("my-work:summary", "/api/my-work/summary");
    return;
  }
  if (href.startsWith("/my-work/notes")) {
    prefetchJson("my-work:notes", "/api/my-work/notes");
    prefetchJson("my-work:summary", "/api/my-work/summary");
    prefetchClients();
    return;
  }
  if (href.startsWith("/my-work")) {
    prefetchJson("my-work:summary", "/api/my-work/summary");
    return;
  }
  if (href === "/") {
    prefetchDashboard();
    return;
  }
  if (href.startsWith("/tasks")) {
    prefetchTasksPage();
    return;
  }
  if (href === "/notifications") {
    prefetchNotifications();
    return;
  }
  if (href === "/task-notifications") {
    prefetchTeamNotifications();
    return;
  }
  if (href === "/chat") {
    prefetchJson("chat:conversations", "/api/chat/conversations");
    prefetchJson("chat:users", "/api/chat/users");
    return;
  }
  if (href === "/activity-log") {
    prefetchActivityLog();
    return;
  }
  if (href === "/clients/diza/bookkeeping") {
    prefetchDizaBookkeeping();
    return;
  }
  if (href.startsWith("/workflow/")) {
    prefetchWorkflow(href);
    return;
  }
  if (href === "/pto-sheet") {
    prefetchPtoSheet();
    return;
  }
  if (href === "/pto-request") {
    prefetchPtoRequests();
    return;
  }
  if (href === "/pto-holiday-calendar") {
    prefetchHolidayCalendar();
    return;
  }
  if (href === "/business-essentials/client-charge-sheet") {
    prefetchClientChargeSheet();
    return;
  }
  if (href === "/business-essentials/budget-subscription") {
    prefetchBudgetSubscription();
    return;
  }
  if (href === "/business-essentials/state-business-registration") {
    prefetchStateBusinessRegistration();
    return;
  }
  if (href === "/admin/users") {
    prefetchAdminUsers();
    return;
  }
  if (href === "/admin/login-history") {
    prefetchLoginHistory();
    return;
  }
  if (href === "/clients" || href === "/clients/new") {
    prefetchClients();
    return;
  }
  if (href === "/clients/business") {
    prefetchClients(ClientCategory.BUSINESS);
    return;
  }
  if (href === "/clients/individual") {
    prefetchClients(ClientCategory.INDIVIDUAL);
    return;
  }
  if (href === "/clients/diza") {
    prefetchClients(ClientCategory.DIZA);
  }
}
