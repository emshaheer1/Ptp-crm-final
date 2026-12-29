"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, BellOff, CheckCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useConfirm } from "@/components/ui/confirm-provider";
import { PageHeader } from "@/components/ui/page-header";
import { NotificationsLoadingSkeleton } from "@/components/ui/loading";
import { WorkStatusSelect } from "@/components/workflow/WorkStatusSelect";
import {
  workStatusToEnum,
  type DeadlineWorkStatusLabel,
} from "@/lib/deadline-work-shared";
import { getDeadlineNotificationHref } from "@/lib/notification-routes";
import { notifyNavigationStart } from "@/lib/navigation-events";
import {
  NOTIFICATIONS_LIST_CACHE_KEY,
  notifyNotificationsUpdated,
  writeNotificationsListCache,
} from "@/lib/notification-events";
import { invalidateDeadlinePageCache } from "@/lib/page-cache";
import { cn, formatDateTime } from "@/lib/utils";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { canClearLists } from "@/lib/permissions";
import { useSession } from "next-auth/react";

export type NotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string | Date;
  pagePath?: string | null;
  notifyClientId?: string | null;
  taxDeadline?: { clientId: string } | null;
  bookkeepingEntry?: { clientId: string } | null;
  salesTaxRecord?: { clientId: string | null } | null;
  payrollRecord?: { clientId: string } | null;
  payrollTaxRecord?: { clientId: string } | null;
  sourceKey?: string | null;
  fieldLabel?: string | null;
  workStatus?: DeadlineWorkStatusLabel | null;
};

const TYPE_LABELS: Record<string, string> = {
  TAX_DEADLINE: "Tax deadline",
  BOOKKEEPING_DEADLINE: "Bookkeeping",
  SALES_TAX_DEADLINE: "Sales tax",
  PAYROLL_DEADLINE: "Payroll",
  PAYROLL_TAX_DEADLINE: "Payroll tax",
  PTO_DENIED: "PTO request",
  TASK_ASSIGNED: "Task assigned",
  TASK_ASSIGNED_ALERT: "Task assigned",
  TASK_DUE: "Task due",
  ADDITIONAL_WORK_LOG: "Due date",
};

function typeLabel(type: string, title?: string) {
  const text = (title ?? "").toLowerCase();
  if (type === "ADDITIONAL_WORK_LOG") {
    if (text.includes("annual report")) return "Annual report";
    if (text.includes("marketing")) return "Marketing budget";
    if (text.includes("renewal") || text.includes("subscription")) return "Budget";
  }
  return TYPE_LABELS[type] ?? type.replace(/_/g, " ").toLowerCase();
}

type ReadFilter = "all" | "unread";
type StageFilter =
  | "all"
  | "coming-up"
  | "due-soon"
  | "one-day"
  | "due-today"
  | "overdue";
type WorkFilter = "all" | "pending" | "completed";
type TypeFilter = "all" | string;

const STAGE_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "coming-up", label: "Coming up" },
  { value: "due-soon", label: "Due soon" },
  { value: "one-day", label: "1 day left" },
  { value: "due-today", label: "Due today" },
  { value: "overdue", label: "Overdue" },
] as const;

function notificationStage(item: NotificationItem): Exclude<StageFilter, "all"> | "other" {
  const field = (item.fieldLabel ?? "").toLowerCase();
  const title = item.title.toLowerCase();
  if (field === "overdue" || title.includes("overdue")) return "overdue";
  if (title.includes("due today")) return "due-today";
  if (field === "one-day" || title.includes("1 day left")) return "one-day";
  if (field === "due-soon" || title.includes("due soon")) return "due-soon";
  if (
    field === "coming-up" ||
    title.includes("coming up") ||
    title.includes("upcoming")
  ) {
    return "coming-up";
  }
  return "other";
}

type NotificationsListProps = {
  initialNotifications?: NotificationItem[];
};

export function NotificationsList({
  initialNotifications,
}: NotificationsListProps = {}) {
  const confirm = useConfirm();
  const { data: session } = useSession();
  const canClear = !!session?.user?.role && canClearLists(session.user.role);
  const { data: fetched, loading, refresh } = useCachedFetch<NotificationItem[]>({
    cacheKey: NOTIFICATIONS_LIST_CACHE_KEY,
    url: "/api/notifications",
  });
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    initialNotifications ?? fetched ?? [],
  );
  const [filter, setFilter] = useState<ReadFilter>("all");
  const [stage, setStage] = useState<StageFilter>("all");
  const [workFilter, setWorkFilter] = useState<WorkFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (fetched) setNotifications(fetched);
  }, [fetched]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const typeOptions = useMemo(() => {
    const labels = new Set(
      notifications.map((item) => typeLabel(item.type, item.title)),
    );
    return [...labels].sort((a, b) => a.localeCompare(b));
  }, [notifications]);

  const visible = useMemo(() => {
    return notifications.filter((item) => {
      if (filter === "unread" && item.read) return false;
      if (stage !== "all" && notificationStage(item) !== stage) return false;
      if (workFilter === "pending" && item.workStatus !== "Pending") return false;
      if (workFilter === "completed" && item.workStatus !== "Completed") return false;
      if (typeFilter !== "all" && typeLabel(item.type, item.title) !== typeFilter) {
        return false;
      }
      return true;
    });
  }, [notifications, filter, stage, workFilter, typeFilter]);

  if (loading && notifications.length === 0) {
    return <NotificationsLoadingSkeleton />;
  }

  async function setWorkStatus(sourceKey: string, status: DeadlineWorkStatusLabel) {
    const previous = notifications.map((item) => ({ ...item }));
    const next =
      status === "Completed"
        ? notifications.filter((item) => item.sourceKey !== sourceKey)
        : notifications.map((item) =>
            item.sourceKey === sourceKey ? { ...item, workStatus: status } : item,
          );
    setNotifications(next);
    writeNotificationsListCache(next);
    const response = await fetch("/api/workflow/deadlines/work-status", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceKey,
        status: workStatusToEnum(status),
      }),
    });
    if (!response.ok) {
      setNotifications(previous);
      writeNotificationsListCache(previous);
      return;
    }
    invalidateDeadlinePageCache();
    notifyNotificationsUpdated();
  }

  async function markRead(id: string) {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read: true }),
    });
    const next = notifications.map((n) => (n.id === id ? { ...n, read: true } : n));
    setNotifications(next);
    writeNotificationsListCache(next);
    notifyNotificationsUpdated();
  }

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    const next = notifications.map((n) => ({ ...n, read: true }));
    setNotifications(next);
    writeNotificationsListCache(next);
    notifyNotificationsUpdated();
  }

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear all notifications?",
      description: "Enter the PIN to permanently remove every notification from your list.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearAll: true, pin }),
    });
    if (!res.ok) return;
    setNotifications([]);
    writeNotificationsListCache([]);
    notifyNotificationsUpdated();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Notifications"
        description="Deadline and task alerts for your workspace"
        actions={
          <>
            <Button
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => void markAllRead()}
              disabled={unreadCount === 0}
            >
              <CheckCheck className="h-3 w-3" />
              Mark all as read
            </Button>
            {canClear && (
              <Button
                variant="destructive"
                size="sm"
                className="h-8 gap-1.5 px-2.5 text-xs"
                onClick={() => void clearAll()}
                disabled={notifications.length === 0}
              >
                <Trash2 className="h-3 w-3" />
                Clear all
              </Button>
            )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex w-fit items-center gap-0.5 rounded-md border border-border bg-muted/40 p-0.5">
          {(
            [
              { key: "all", label: "All", count: notifications.length },
              { key: "unread", label: "Unread", count: unreadCount },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              aria-current={filter === tab.key ? "page" : undefined}
              className={cn(
                "rounded-sm px-2.5 py-1 text-[11px] font-medium transition-colors",
                filter === tab.key
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-background hover:text-ink",
              )}
            >
              {tab.label}
              <span
                className={cn(
                  "ml-1 tabular-nums font-normal",
                  filter === tab.key
                    ? "text-primary-foreground/75"
                    : "text-muted-foreground",
                )}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
        <Select
          value={stage}
          onValueChange={(value) => setStage(value as StageFilter)}
        >
          <SelectTrigger className="h-8 w-[150px]" aria-label="Filter by due status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STAGE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={workFilter}
          onValueChange={(value) => setWorkFilter(value as WorkFilter)}
        >
          <SelectTrigger className="h-8 w-[140px]" aria-label="Filter by work status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All work</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="h-8 w-[160px]" aria-label="Filter by type">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {typeOptions.map((label) => (
              <SelectItem key={label} value={label}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/40 py-14 text-center">
          <BellOff className="mb-2 h-5 w-5 text-muted-foreground/50" />
          <p className="text-[12px] font-medium text-ink">
            {notifications.length === 0
              ? filter === "unread"
                ? "No unread notifications"
                : "No notifications"
              : "No notifications match these filters"}
          </p>
          <p className="mt-1 max-w-sm text-[11px] leading-snug text-muted-foreground">
            {notifications.length === 0
              ? filter === "unread"
                ? "You're caught up. New alerts will appear here."
                : "Alerts appear when a deadline is coming up (7 days), due soon (3 days), 1 day left, or overdue."
              : "Try All statuses or All work to see more."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <ul className="divide-y divide-border">
            {visible.map((n) => {
              const href = getDeadlineNotificationHref(n);
              return (
                <li
                  key={n.id}
                  className={cn(
                    "group grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-1 px-3.5 py-2 transition-colors hover:bg-canvas-soft sm:px-4",
                    !n.read && "bg-primary/[0.02]",
                  )}
                >
                  <span className="mt-[5px] flex h-3 w-3 shrink-0 items-center justify-center">
                    {!n.read ? (
                      <span
                        className="block h-1.5 w-1.5 rounded-full bg-red-500"
                        title="Unread"
                      />
                    ) : null}
                  </span>

                  <div className="min-w-0">
                    <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                      <p
                        className={cn(
                          "truncate text-[12px] leading-snug text-ink",
                          !n.read ? "font-medium" : "font-normal",
                        )}
                      >
                        {n.title}
                      </p>
                      {!n.read && (
                        <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wide text-red-500">
                          New
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {n.message}
                    </p>
                    <p className="mt-1 text-[10px] leading-none text-muted-foreground/80">
                      <span>{typeLabel(n.type, n.title)}</span>
                      <span className="mx-1 opacity-40">·</span>
                      <span>{formatDateTime(n.createdAt)}</span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-center sm:gap-2.5">
                    {n.sourceKey ? (
                      <WorkStatusSelect
                        value={n.workStatus ?? "Pending"}
                        triggerClassName="h-7 w-[118px]"
                        onChange={(status) => void setWorkStatus(n.sourceKey!, status)}
                      />
                    ) : null}
                    {!n.read && (
                      <button
                        type="button"
                        onClick={() => void markRead(n.id)}
                        className="hidden text-[10px] text-muted-foreground transition-colors hover:text-ink sm:inline"
                      >
                        Mark read
                      </button>
                    )}
                    {href ? (
                      <Link
                        href={href}
                        prefetch={false}
                        onClick={() => notifyNavigationStart(href)}
                        className="inline-flex items-center gap-0.5 text-[10px] font-medium text-primary hover:underline"
                      >
                        View
                        <ArrowUpRight className="h-2.5 w-2.5" />
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
