"use client";

import Link from "next/link";
import { useEffect, type ReactNode } from "react";
import { AlertTriangle, ArrowUpRight, BellOff, CalendarClock, ClipboardList, ClipboardX } from "lucide-react";
import { ClientCategory, Role, TaskStatus } from "@prisma/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardHero } from "@/components/dashboard/DashboardHero";
import { DashboardRecentClients } from "@/components/dashboard/DashboardRecentClients";
import {
  DashboardUpcomingDeadlines,
  type DashboardUpcomingDeadline,
} from "@/components/dashboard/DashboardUpcomingDeadlines";
import { DashboardLoadingSkeleton } from "@/components/ui/loading";
import {
  DashboardCharts,
  DashboardClientStatusCard,
  type DashboardChartCounts,
  type DashboardRecentActivity,
  type DashboardWorkHistoryItem,
  type DashboardWorkHistoryMonth,
} from "@/components/dashboard/DashboardCharts";
import { formatDate, formatDateTime } from "@/lib/utils";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import type { NotificationItem } from "@/components/notifications/NotificationsList";
import {
  NOTIFICATIONS_LIST_CACHE_KEY,
  NOTIFICATIONS_UPDATED_EVENT,
} from "@/lib/notification-events";
import { cn } from "@/lib/utils";

type DashboardData = {
  firstName: string;
  role: Role;
  pendingTasks: number;
  deadlineCount: number;
  dueSoon: number;
  tasks: Array<{
    id: string;
    title: string;
    status: TaskStatus;
    dueDate: string | null;
    client: { name: string } | null;
  }>;
  upcomingDeadlines?: DashboardUpcomingDeadline[];
  clients: Array<{
    id: string;
    name: string;
    companyName?: string;
    email: string | null;
    phone: string | null;
    status: string;
    category: ClientCategory;
  }>;
  charts?: DashboardChartCounts;
  recentActivity?: DashboardRecentActivity[];
  workHistoryByMonth?: DashboardWorkHistoryMonth[];
  recentWorkHistory?: DashboardWorkHistoryItem[];
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    read: boolean;
    createdAt: string;
  }>;
};

function DashboardHeaderLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium leading-none text-primary hover:underline"
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" />
    </Link>
  );
}

export function DashboardOverview() {
  const { data, loading, error, refresh } = useCachedFetch<DashboardData>({
    cacheKey: "dashboard:overview:v18",
    url: "/api/dashboard/overview",
  });

  const {
    data: pageNotifications,
    refresh: refreshNotifications,
  } = useCachedFetch<NotificationItem[]>({
    cacheKey: NOTIFICATIONS_LIST_CACHE_KEY,
    url: "/api/notifications",
  });

  useEffect(() => {
    const onUpdated = () => void refreshNotifications();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
  }, [refreshNotifications]);

  if (loading && !data) {
    return <DashboardLoadingSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="panel-card px-6 py-14 text-center">
        <p className="text-[13px] font-medium text-ink">Dashboard could not load</p>
        <p className="mt-1 text-[12px] text-muted-foreground">{error}</p>
        <div className="mt-4 flex items-center justify-center gap-4">
          <button
            type="button"
            className="text-[12px] font-medium text-primary hover:underline"
            onClick={() => void refresh()}
          >
            Try again
          </button>
          <Link href="/login" className="text-[12px] font-medium text-primary hover:underline">
            Log out / sign in
          </Link>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const isEmployee = data.role === Role.EMPLOYEE;
  const notifications = (pageNotifications ?? []).slice(0, 5);
  const recentTasks = data.tasks ?? [];
  const unreadNotificationCount = notifications.filter((n) => !n.read).length;
  const pendingRecentTaskCount = recentTasks.filter(
    (task) => task.status === TaskStatus.PENDING,
  ).length;

  return (
    <div className="space-y-4">
      <DashboardHero firstName={data.firstName} />

      <div className="grid items-stretch gap-3 md:grid-cols-3">
        <Card className="stat-card dash-chart-card">
          <CardHeader className="flex flex-row items-start justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {isEmployee ? "My Tasks" : "Open Tasks"}
            </CardTitle>
            <span className="rounded-xl bg-[#e7f3ec] p-2.5 text-[#1b5c40]">
              <ClipboardList className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="font-display text-[22px] font-semibold tracking-tight text-ink">{data.pendingTasks}</p>
            <p className="mt-1 text-xs text-muted-foreground">Awaiting completion</p>
          </CardContent>
        </Card>
        <Card className="stat-card dash-chart-card" style={{ animationDelay: "70ms" }}>
          <CardHeader className="flex flex-row items-start justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Deadlines this month
            </CardTitle>
            <span className="rounded-xl bg-[#e8f5ee] p-2.5 text-[#1b5c40]">
              <CalendarClock className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="font-display text-[22px] font-semibold tracking-tight text-ink">{data.deadlineCount}</p>
            <p className="mt-1 text-xs text-muted-foreground">Coming up this month</p>
          </CardContent>
        </Card>
        <Card className="stat-card dash-chart-card" style={{ animationDelay: "140ms" }}>
          <CardHeader className="flex flex-row items-start justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Urgent Deadlines
            </CardTitle>
            <span className="rounded-xl bg-[#fde8e4] p-2.5 text-[#b42318]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <p className="font-display text-[22px] font-semibold tracking-tight text-[#b42318]">{data.dueSoon}</p>
            <p className="mt-1 text-xs text-muted-foreground">Due within 3 days or overdue</p>
          </CardContent>
        </Card>
      </div>

      <DashboardCharts
        charts={data.charts}
        role={data.role}
        recentActivity={data.recentActivity}
        workHistoryByMonth={data.workHistoryByMonth}
        recentWorkHistory={data.recentWorkHistory}
      />

      <div className="grid items-stretch gap-3 lg:grid-cols-2">
        <Card className="panel-card overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <CardTitle className="text-base">Notifications</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {unreadNotificationCount > 0
                  ? `${unreadNotificationCount} unread`
                  : "You're caught up"}
              </p>
            </div>
            <DashboardHeaderLink href="/notifications">View all</DashboardHeaderLink>
          </CardHeader>
          <CardContent className="p-0">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <BellOff className="mb-3 h-7 w-7 text-muted-foreground/50" />
                <p className="text-sm font-medium text-ink">No notifications yet</p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Deadline and task alerts will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((notification) => (
                  <li
                    key={notification.id}
                    className="flex items-start gap-2.5 px-4 py-2.5 transition-colors hover:bg-canvas-soft sm:px-5"
                  >
                    <div className="mt-1 w-1.5 shrink-0">
                      {!notification.read && (
                        <span
                          className="block h-1.5 w-1.5 rounded-full bg-red-500"
                          title="Unread"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <p
                          className={cn(
                            "truncate text-[12px] leading-snug text-ink",
                            !notification.read ? "font-medium" : "font-normal",
                          )}
                        >
                          {notification.title}
                        </p>
                        {!notification.read && (
                          <span className="text-[10px] font-medium text-red-500">
                            New
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] leading-snug text-body">
                        {notification.message}
                      </p>
                      <p className="mt-1 text-[10px] text-muted-foreground">
                        {formatDateTime(notification.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <DashboardUpcomingDeadlines deadlines={data.upcomingDeadlines ?? []} />
      </div>

      <div className="grid items-stretch gap-3 lg:grid-cols-2">
        <Card className="panel-card overflow-hidden">
          <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border pb-4">
            <div className="min-w-0">
              <CardTitle className="text-base">Recent Tasks</CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {pendingRecentTaskCount > 0
                  ? `${pendingRecentTaskCount} pending`
                  : "You're caught up"}
              </p>
            </div>
            <DashboardHeaderLink href="/tasks">View all</DashboardHeaderLink>
          </CardHeader>
          <CardContent className="p-0">
            {recentTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <ClipboardX className="mb-3 h-7 w-7 text-muted-foreground/50" />
                <p className="text-sm font-medium text-ink">No tasks yet</p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  Assigned work will show up here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentTasks.map((task) => {
                  const pending = task.status === TaskStatus.PENDING;
                  return (
                    <li key={task.id}>
                      <Link
                        href="/tasks"
                        prefetch
                        onClick={() => notifyNavigationStart("/tasks")}
                        className="flex items-start gap-2.5 px-4 py-2.5 transition-colors hover:bg-canvas-soft sm:px-5"
                      >
                        <div className="mt-1 w-1.5 shrink-0">
                          {pending && (
                            <span
                              className="block h-1.5 w-1.5 rounded-full bg-red-500"
                              title="Pending"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                            <p
                              className={cn(
                                "truncate text-[12px] leading-snug text-ink",
                                pending ? "font-medium" : "font-normal",
                              )}
                            >
                              {task.title}
                            </p>
                            {pending && (
                              <span className="text-[10px] font-medium text-red-500">
                                Pending
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-1 text-[11px] leading-snug text-body">
                            {task.client?.name ?? "No client"}
                          </p>
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {task.dueDate ? `Due ${formatDate(task.dueDate)}` : "No due date"}
                          </p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <DashboardClientStatusCard charts={data.charts} />
      </div>

      <DashboardRecentClients clients={data.clients ?? []} />
    </div>
  );
}
