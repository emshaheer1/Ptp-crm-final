"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-provider";
import { InlineTableLoader } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableNameClassName,
} from "@/components/ui/table";
import {
  ACTIVITY_LOG_PAGE_SIZE,
  activityActionLabel,
  activityRoleLabel,
} from "@/lib/activity-log-display";
import { getActivityRecordHref } from "@/lib/activity-log-routes";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { useSession } from "next-auth/react";
import { ActivityAction, Role } from "@prisma/client";
import { canClearLists } from "@/lib/permissions";
import { cn, formatDateTime } from "@/lib/utils";
import { notifyActivityLogUpdated } from "@/lib/activity-log-events";
import { useCachedFetch } from "@/hooks/use-cached-fetch";

function isLogUnread(log: ActivityLogItem, lastViewedAt: string | null) {
  if (!lastViewedAt) return true;
  return new Date(log.createdAt) > new Date(lastViewedAt);
}

export type ActivityLogItem = {
  id: string;
  userName: string;
  userEmail: string;
  userRole: Role;
  action: ActivityAction;
  module: string;
  description: string;
  entityId: string | null;
  entityLabel: string | null;
  entityPath: string | null;
  createdAt: string;
};

type ActivityLogListProps = {
  initialLogs?: ActivityLogItem[];
};

type ActivityLogResponse = {
  logs: ActivityLogItem[];
  lastViewedAt: string | null;
  unreadCount: number;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

function actionPillClass(action: ActivityAction | string) {
  switch (action) {
    case ActivityAction.CREATE:
      return "table-meta bg-[#dcfce7] text-[#166534]";
    case ActivityAction.UPDATE:
      return "table-meta bg-[#e0f2fe] text-[#0369a1]";
    case ActivityAction.DELETE:
      return "table-meta bg-[#fde8e4] text-[#b42318]";
    default:
      return "table-meta bg-[#f2f4f7] text-[#475467]";
  }
}

function rolePillClass(role: Role) {
  if (role === Role.ADMIN) return "table-meta bg-violet-50 text-violet-700";
  if (role === Role.MANAGER) return "table-meta bg-blue-50 text-blue-700";
  return "table-meta bg-emerald-50 text-emerald-700";
}

function visiblePageItems(current: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, current]);
  if (current - 1 > 1) pages.add(current - 1);
  if (current + 1 < totalPages) pages.add(current + 1);
  const sorted = [...pages].sort((a, b) => a - b);
  const items: Array<number | "ellipsis"> = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) items.push("ellipsis");
    items.push(sorted[i]);
  }
  return items;
}

export function ActivityLogList({ initialLogs }: ActivityLogListProps = {}) {
  const confirm = useConfirm();
  const { data: session } = useSession();
  const canClear = !!session?.user?.role && canClearLists(session.user.role);
  const markedViewed = useRef(false);
  const didRefresh = useRef(false);
  const queryRef = useRef("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (queryRef.current === query) return;
    queryRef.current = query;
    setPage(1);
  }, [query]);

  const listUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(ACTIVITY_LOG_PAGE_SIZE));
    if (query) params.set("q", query);
    return `/api/activity-log?${params.toString()}`;
  }, [page, query]);

  const cacheKey =
    page === 1 && !query ? "activity-log:list" : `activity-log:list:${page}:${query}`;

  const { data: fetched, fetching, refresh } = useCachedFetch<ActivityLogResponse>({
    cacheKey,
    url: listUrl,
    parse: (data) => {
      if (Array.isArray(data)) {
        const logs = data as ActivityLogItem[];
        return {
          logs,
          lastViewedAt: null,
          unreadCount: 0,
          page: 1,
          pageSize: logs.length || ACTIVITY_LOG_PAGE_SIZE,
          total: logs.length,
          totalPages: 1,
        };
      }
      const payload = data as Partial<ActivityLogResponse>;
      const logs = payload.logs ?? [];
      const pageSize = payload.pageSize ?? ACTIVITY_LOG_PAGE_SIZE;
      const total = payload.total ?? logs.length;
      return {
        logs,
        lastViewedAt: payload.lastViewedAt ?? null,
        unreadCount: payload.unreadCount ?? 0,
        page: payload.page ?? 1,
        pageSize,
        total,
        totalPages: payload.totalPages ?? Math.max(1, Math.ceil(total / pageSize)),
      };
    },
  });

  const [logs, setLogs] = useState<ActivityLogItem[]>(initialLogs ?? fetched?.logs ?? []);
  const [unreadCount, setUnreadCount] = useState(fetched?.unreadCount ?? 0);
  const [newLogIds, setNewLogIds] = useState<Set<string>>(new Set());
  const orderedLogs = useMemo(
    () => sortRowsByOrder(logs, tableOrder, (log) => rowTime(log.createdAt)),
    [logs, tableOrder],
  );

  useEffect(() => {
    if (didRefresh.current) return;
    didRefresh.current = true;
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!fetched) {
      setLogs([]);
      return;
    }
    setLogs(fetched.logs);
    setUnreadCount(fetched.unreadCount);
    setNewLogIds(
      new Set(
        fetched.logs
          .filter((log) => isLogUnread(log, fetched.lastViewedAt))
          .map((log) => log.id)
      )
    );
    if (fetched.totalPages > 0 && page > fetched.totalPages) {
      setPage(fetched.totalPages);
    }
  }, [fetched, page]);

  const total = fetched?.total ?? logs.length;
  const totalPages = fetched?.totalPages ?? 1;
  const pageSize = fetched?.pageSize ?? ACTIVITY_LOG_PAGE_SIZE;
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);

  const pdfColumns = [
    { header: "Date & Time", cell: (log: ActivityLogItem) => formatDateTime(log.createdAt) },
    { header: "User", cell: (log: ActivityLogItem) => log.userName },
    { header: "Username", cell: (log: ActivityLogItem) => log.userEmail },
    { header: "Role", cell: (log: ActivityLogItem) => activityRoleLabel(log.userRole) },
    { header: "Action", cell: (log: ActivityLogItem) => activityActionLabel(log.action) },
    { header: "Module", cell: (log: ActivityLogItem) => log.module },
    { header: "Description", cell: (log: ActivityLogItem) => log.description },
    {
      header: "Record",
      cell: (log: ActivityLogItem) => log.entityLabel || log.module,
    },
  ];

  useEffect(() => {
    if (!fetched || markedViewed.current) return;
    markedViewed.current = true;
    void fetch("/api/activity-log", { method: "PATCH" }).then(() => {
      setUnreadCount(0);
      notifyActivityLogUpdated();
    });
  }, [fetched]);

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear activity log?",
      description:
        "Enter the PIN to permanently remove all activity log entries. This cannot be undone.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch("/api/activity-log", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (res.ok) {
      setLogs([]);
      setUnreadCount(0);
      setNewLogIds(new Set());
      setPage(1);
      notifyActivityLogUpdated();
      await refresh();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="page-title">Activity Log</h1>
            {unreadCount > 0 && (
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-500 px-2 text-xs font-bold text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </div>
          <p className="page-subtitle">
            Full audit trail of create, edit, and delete actions across all modules
          </p>
        </div>
        {canClear && (
          <Button
            variant="destructive"
            size="sm"
            className="h-8 gap-1.5 px-2.5 text-xs"
            onClick={clearAll}
            disabled={total === 0}
          >
            <Trash2 className="h-3 w-3" />
            Clear all
          </Button>
        )}
      </div>

      <div>
      <TableToolbar
        title="Activity Log"
        pdfColumns={pdfColumns}
        pdfRows={orderedLogs}
        extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
        pdfLandscape
        searchValue={search}
        onSearchChange={setSearch}
      />

      <Card className="overflow-hidden rounded-none border-x border-b border-t-0 shadow-none">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap">Date &amp; Time</TableHead>
                <TableHead className="whitespace-nowrap">User</TableHead>
                <TableHead className="whitespace-nowrap">Role</TableHead>
                <TableHead className="whitespace-nowrap">Action</TableHead>
                <TableHead className="whitespace-nowrap">Module</TableHead>
                <TableHead className="min-w-[220px]">Description</TableHead>
                <TableHead className="whitespace-nowrap">Record</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fetching && logs.length === 0 ? (
                <InlineTableLoader colSpan={7} message="Loading activity log..." />
              ) : (
                orderedLogs.map((log) => {
                  const recordHref = getActivityRecordHref(log);

                  return (
                    <TableRow key={log.id}>
                      <TableCell className="whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          {newLogIds.has(log.id) && (
                            <span
                              className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500"
                              title="New"
                            />
                          )}
                          {formatDateTime(log.createdAt)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <div className={tableNameClassName}>{log.userName}</div>
                        <div className="text-muted-foreground">{log.userEmail}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className={rolePillClass(log.userRole)}>
                          {activityRoleLabel(log.userRole)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className={actionPillClass(log.action)}>
                          {activityActionLabel(log.action)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{log.module}</TableCell>
                      <TableCell>{log.description}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {recordHref ? (
                          <Link
                            href={recordHref}
                            prefetch={false}
                            onClick={() => notifyNavigationStart(recordHref)}
                            className="table-meta inline-flex items-center gap-1 font-medium text-[#1b5c40] hover:underline"
                          >
                            View details
                            <ArrowRight className="h-3 w-3 -rotate-45" />
                          </Link>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
              {!fetching && logs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                    {query
                      ? "No entries match your search."
                      : "No activity recorded yet. Actions will appear here when records are created, edited, or deleted."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          {total > 0 && (
            <div className="flex flex-col gap-3 border-t border-[#eef2f6] bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Showing {rangeStart}–{rangeEnd} of {total}
              </p>
              <nav
                className="flex flex-wrap items-center gap-1"
                aria-label="Activity log pages"
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2"
                  disabled={page <= 1 || fetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                {visiblePageItems(page, totalPages).map((item, index) =>
                  item === "ellipsis" ? (
                    <span
                      key={`ellipsis-${index}`}
                      className="px-1.5 text-xs text-muted-foreground"
                    >
                      …
                    </span>
                  ) : (
                    <Button
                      key={item}
                      type="button"
                      variant={item === page ? "default" : "outline"}
                      size="sm"
                      className={cn("h-8 min-w-8 px-2", item === page && "pointer-events-none")}
                      disabled={fetching}
                      aria-current={item === page ? "page" : undefined}
                      onClick={() => setPage(item)}
                    >
                      {item}
                    </Button>
                  ),
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 px-2"
                  disabled={page >= totalPages || fetching}
                  onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </nav>
            </div>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
