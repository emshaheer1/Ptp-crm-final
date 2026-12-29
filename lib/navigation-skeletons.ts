import type { ComponentType } from "react";
import { isClientListSlug } from "@/lib/source-page-path";
import {
  ActivityLogPageLoadingSkeleton,
  ClientModuleLoadingSkeleton,
  ClientsPageLoadingSkeleton,
  DashboardLoadingSkeleton,
  NotificationsLoadingSkeleton,
  TablePageLoadingSkeleton,
  TasksPageLoadingSkeleton,
} from "@/components/ui/loading";

type SkeletonComponent = ComponentType;

function pathOnly(href: string) {
  try {
    const url = new URL(href, "http://local");
    return url.pathname;
  } catch {
    return href.split("?")[0] ?? href;
  }
}

function isClientsList(path: string) {
  return (
    path === "/clients" ||
    path === "/clients/new" ||
    path === "/clients/business" ||
    path === "/clients/individual" ||
    path === "/clients/diza"
  );
}

function isClientModule(path: string) {
  return /^\/clients\/[^/]+\/(bookkeeping|payroll|payroll-tax|sales-tax)$/.test(
    path
  );
}

function isClientDetail(path: string) {
  const match = path.match(/^\/clients\/([^/]+)$/);
  if (!match) return false;
  return !isClientListSlug(match[1]);
}

const matchers: { match: (path: string) => boolean; Skeleton: SkeletonComponent }[] = [
  { match: (p) => p === "/", Skeleton: DashboardLoadingSkeleton },
  { match: isClientsList, Skeleton: ClientsPageLoadingSkeleton },
  {
    match: (p) => p === "/clients/diza/bookkeeping",
    Skeleton: TablePageLoadingSkeleton,
  },
  {
    match: (p) => /^\/clients\/[^/]+\/tax-returns$/.test(p),
    Skeleton: TablePageLoadingSkeleton,
  },
  { match: isClientModule, Skeleton: ClientModuleLoadingSkeleton },
  { match: isClientDetail, Skeleton: ClientModuleLoadingSkeleton },
  { match: (p) => p.startsWith("/my-work"), Skeleton: TablePageLoadingSkeleton },
  { match: (p) => p.startsWith("/tasks"), Skeleton: TasksPageLoadingSkeleton },
  { match: (p) => p === "/notifications", Skeleton: NotificationsLoadingSkeleton },
  { match: (p) => p === "/task-notifications", Skeleton: NotificationsLoadingSkeleton },
  { match: (p) => p === "/chat", Skeleton: TablePageLoadingSkeleton },
  { match: (p) => p === "/activity-log", Skeleton: ActivityLogPageLoadingSkeleton },
  { match: (p) => p.startsWith("/admin"), Skeleton: TablePageLoadingSkeleton },
  { match: (p) => p === "/pto-sheet" || p === "/pto-request" || p === "/pto-holiday-calendar", Skeleton: TablePageLoadingSkeleton },
  { match: (p) => p.startsWith("/business-essentials"), Skeleton: TablePageLoadingSkeleton },
  {
    match: (p) =>
      p.startsWith("/workflow/deadlines") ||
      p.startsWith("/workflow/additional-work-log") ||
      p.startsWith("/workflow/new-tax-tracker") ||
      p.startsWith("/workflow/tax-tracker") ||
      p.startsWith("/workflow/franchise-tax-tracker") ||
      p.startsWith("/workflow/annual-report-tracker"),
    Skeleton: TablePageLoadingSkeleton,
  },
  {
    match: (p) => p.startsWith("/workflow"),
    Skeleton: TablePageLoadingSkeleton,
  },
];

export function getNavigationSkeleton(path: string): SkeletonComponent {
  const clean = pathOnly(path);
  return matchers.find((m) => m.match(clean))?.Skeleton ?? TablePageLoadingSkeleton;
}
