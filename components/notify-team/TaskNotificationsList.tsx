"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CheckCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-provider";
import { InlineTableLoader } from "@/components/ui/loading";
import { PageHeader } from "@/components/ui/page-header";
import { TableToolbar } from "@/components/ui/table-toolbar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableNameClassName,
} from "@/components/ui/table";
import { cn, formatDateTime } from "@/lib/utils";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { canClearLists } from "@/lib/permissions";
import { useSession } from "next-auth/react";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  TEAM_NOTIFY_CACHE_KEY,
  TEAM_NOTIFY_UPDATED_EVENT,
  isTeamNotifyRecord,
} from "@/lib/notify-team";
import { notifyNavigationStart } from "@/lib/navigation-events";

export type TeamNotificationItem = {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string | Date;
  senderId: string | null;
  senderName: string | null;
  documentLabel: string | null;
  clientName: string | null;
  notifyClientId: string | null;
  pagePath: string | null;
  sender?: { id: string; firstName: string; username: string } | null;
};

function senderLabel(item: TeamNotificationItem) {
  return item.senderName || item.sender?.firstName || "A teammate";
}

function messageClassName(title: string) {
  const key = title.trim().toLowerCase();
  if (key.includes("urgent") || key.includes("correction")) {
    return "font-semibold text-red-600";
  }
  if (key.includes("review") || key.includes("ready")) {
    return "font-semibold text-primary";
  }
  if (key.includes("email") || key.includes("call")) {
    return "font-semibold text-sky-600";
  }
  return "font-semibold text-ink";
}

export function TaskNotificationsList() {
  const confirm = useConfirm();
  const { data: session } = useSession();
  const canClear = !!session?.user?.role && canClearLists(session.user.role);
  const { data: fetched, loading, refresh } = useCachedFetch<TeamNotificationItem[]>({
    cacheKey: TEAM_NOTIFY_CACHE_KEY,
    url: "/api/notify-team",
    parse: (data) =>
      Array.isArray(data) ? data.filter(isTeamNotifyRecord) : [],
  });
  const [notifications, setNotifications] = useState<TeamNotificationItem[]>(
    () => (fetched ?? []).filter(isTeamNotifyRecord),
  );
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (fetched) setNotifications(fetched.filter(isTeamNotifyRecord));
  }, [fetched]);

  useEffect(() => {
    function onUpdated() {
      void refresh();
    }
    window.addEventListener(TEAM_NOTIFY_UPDATED_EVENT, onUpdated);
    window.addEventListener("focus", onUpdated);
    return () => {
      window.removeEventListener(TEAM_NOTIFY_UPDATED_EVENT, onUpdated);
      window.removeEventListener("focus", onUpdated);
    };
  }, [refresh]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  const visible = useMemo(() => {
    const scoped =
      filter === "unread" ? notifications.filter((n) => !n.read) : notifications;
    const rows = scoped.filter((n) =>
      matchesTableSearch(search, [
        formatDateTime(n.createdAt),
        senderLabel(n),
        n.documentLabel,
        n.clientName,
        n.title,
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (notification) => rowTime(notification.createdAt));
  }, [notifications, filter, search, tableOrder]);

  async function markRead(id: string) {
    await fetch("/api/notify-team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, read: true }),
    });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    window.dispatchEvent(new Event(TEAM_NOTIFY_UPDATED_EVENT));
  }

  async function markAllRead() {
    await fetch("/api/notify-team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    window.dispatchEvent(new Event(TEAM_NOTIFY_UPDATED_EVENT));
  }

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear task notifications?",
      description: "Enter the PIN to permanently remove Notify Team alerts from your list.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    await fetch("/api/notify-team", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clearAll: true, pin }),
    });
    setNotifications([]);
    window.dispatchEvent(new Event(TEAM_NOTIFY_UPDATED_EVENT));
    await refresh();
  }

  const pdfColumns = [
    { header: "Date & Time", cell: (n: TeamNotificationItem) => formatDateTime(n.createdAt) },
    { header: "From", cell: (n: TeamNotificationItem) => senderLabel(n) },
    { header: "Document", cell: (n: TeamNotificationItem) => n.documentLabel || "—" },
    { header: "Client", cell: (n: TeamNotificationItem) => n.clientName || "—" },
    { header: "Message", cell: (n: TeamNotificationItem) => n.title },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        className="border-b-0"
        title="Task notification"
        description="Notify Team alerts sent only to you"
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs"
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
                className="h-8 gap-1.5 text-xs"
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

      <div>
        <TableToolbar
          title="Task notification"
          pdfColumns={pdfColumns}
          pdfRows={visible}
          searchValue={search}
          onSearchChange={setSearch}
          extra={
            <>
              <div className="table-toolbar-tabs">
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
                        ? "bg-primary text-primary-foreground"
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
              <TableOrderSelect value={tableOrder} onChange={setTableOrder} />
            </>
          }
        />
        <Card className="overflow-hidden rounded-none border-x border-b border-t-0 shadow-none">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow className="table-header-brand">
                  <TableHead className="whitespace-nowrap">Date &amp; Time</TableHead>
                  <TableHead className="whitespace-nowrap">From</TableHead>
                  <TableHead className="whitespace-nowrap">Document</TableHead>
                  <TableHead className="whitespace-nowrap">Client</TableHead>
                  <TableHead className="whitespace-nowrap">Message</TableHead>
                  <TableHead className="whitespace-nowrap">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && notifications.length === 0 ? (
                  <InlineTableLoader colSpan={6} message="Loading task notifications..." />
                ) : (
                  visible.map((n) => {
                    const href =
                      n.pagePath ||
                      (n.notifyClientId ? `/clients/${n.notifyClientId}` : null);
                    return (
                      <TableRow key={n.id}>
                        <TableCell className="whitespace-nowrap">
                          <span className="inline-flex items-center gap-2">
                            {!n.read && (
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500"
                                title="Unread"
                              />
                            )}
                            {formatDateTime(n.createdAt)}
                          </span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className={tableNameClassName}>{senderLabel(n)}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {n.documentLabel || "—"}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className={tableNameClassName}>{n.clientName || "—"}</div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <span className={messageClassName(n.title)}>{n.title}</span>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            {!n.read && (
                              <button
                                type="button"
                                className="table-meta font-medium text-[#344054]"
                                onClick={() => void markRead(n.id)}
                              >
                                Mark as read
                              </button>
                            )}
                            {href ? (
                              <Link
                                href={href}
                                prefetch={false}
                                onClick={() => {
                                  notifyNavigationStart(href);
                                  if (!n.read) void markRead(n.id);
                                }}
                                className="table-meta inline-flex items-center gap-1 font-medium text-[#1b5c40] hover:underline"
                              >
                                View details
                                <ArrowRight className="h-3 w-3 -rotate-45" />
                              </Link>
                            ) : (
                              !n.read ? null : <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
                {!loading && visible.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                      {notifications.length === 0
                        ? "No task notifications yet. Alerts sent with Notify Team appear here."
                        : "No entries match your search."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
