import { NOTIFICATIONS_LIST_CACHE_KEY } from "@/lib/notification-events";
import { readPageCache } from "@/lib/page-cache";
import {
  DEFAULT_HOLIDAY_YEAR,
  holidayCalendarCacheKey,
} from "@/lib/holidays";
import {
  DEFAULT_PTO_YEAR,
  ptoRequestsCacheKey,
  ptoSheetCacheKey,
} from "@/lib/pto-sheet";
import { TEAM_NOTIFY_CACHE_KEY } from "@/lib/notify-team";
import {
  defaultDizaBookkeepingMonth,
  defaultDizaBookkeepingYear,
  dizaBookkeepingCacheKey,
} from "@/lib/diza-bookkeeping";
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

function pathOnly(href: string) {
  try {
    return new URL(href, "http://local").pathname;
  } catch {
    return href.split("?")[0] ?? href;
  }
}

/** Map a route to its client page-cache key. */
export function getCacheKeyForPath(href: string): string | null {
  const path = pathOnly(href);

  if (path === "/") return "dashboard:overview:v17";
  if (path === "/business-essentials/state-business-registration") {
    return STATE_BUSINESS_REGISTRATION_CACHE_KEY;
  }
  if (path === "/clients") return clientsPageCacheKey();
  if (path === "/clients/business") return clientsPageCacheKey("BUSINESS");
  if (path === "/clients/individual") return clientsPageCacheKey("INDIVIDUAL");
  if (path === "/clients/diza") return clientsPageCacheKey("DIZA");
  if (path === "/clients/diza/bookkeeping") {
    return dizaBookkeepingCacheKey(
      defaultDizaBookkeepingYear(),
      defaultDizaBookkeepingMonth(),
    );
  }
  if (path.startsWith("/tasks")) return "tasks:page:v2";
  if (path === "/notifications") return NOTIFICATIONS_LIST_CACHE_KEY;
  if (path === "/task-notifications") return TEAM_NOTIFY_CACHE_KEY;
  if (path === "/activity-log") return "activity-log:list";
  if (path === "/admin/users") return "admin:users";
  if (path === "/admin/login-history") return "admin:login-history";
  if (path === "/pto-sheet") return ptoSheetCacheKey(DEFAULT_PTO_YEAR);
  if (path === "/pto-request") return ptoRequestsCacheKey(DEFAULT_PTO_YEAR, "ALL");
  if (path === "/pto-holiday-calendar") return holidayCalendarCacheKey(DEFAULT_HOLIDAY_YEAR);

  const clientTaxReturns = path.match(/^\/clients\/([^/]+)\/tax-returns$/);
  if (clientTaxReturns) {
    return taxTrackerClientCacheKey(clientTaxReturns[1], DEFAULT_NEW_TAX_TRACKER_YEAR);
  }

  const clientModule = path.match(
    /^\/clients\/([^/]+)\/(payroll|payroll-tax|sales-tax|bookkeeping)$/
  );
  if (clientModule) {
    return `clients:${clientModule[1]}:${clientModule[2]}`;
  }

  if (path.startsWith("/workflow/deadline-calendar")) {
    return deadlineCalendarCacheKey(DEFAULT_DEADLINE_YEAR);
  }
  if (path.startsWith("/workflow/deadlines")) {
    return deadlineCacheKey(DEFAULT_DEADLINE_YEAR);
  }
  if (path.startsWith("/workflow/additional-work-log")) {
    return workLogCacheKey(DEFAULT_WORKFLOW_YEAR);
  }
  if (path.startsWith("/workflow/new-tax-tracker")) {
    return taxTrackerCacheKey(DEFAULT_NEW_TAX_TRACKER_YEAR, "NEW");
  }
  if (path.startsWith("/workflow/tax-tracker")) {
    return taxTrackerCacheKey(DEFAULT_TAX_TRACKER_YEAR, "OLD");
  }
  if (path.startsWith("/workflow/franchise-tax-tracker")) {
    return franchiseTaxTrackerCacheKey(DEFAULT_WORKFLOW_YEAR);
  }
  if (path.startsWith("/workflow/annual-report-tracker")) {
    return annualReportTrackerCacheKey(DEFAULT_WORKFLOW_YEAR);
  }

  return null;
}

export function hasCachedDataForPath(href: string): boolean {
  const key = getCacheKeyForPath(href);
  if (!key) return false;
  // Any in-TTL cache counts as "warm" for instant navigation UX.
  return readPageCache(key) !== undefined;
}
