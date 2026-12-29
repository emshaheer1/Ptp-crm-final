"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, BellOff, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn, formatDateTime } from "@/lib/utils";
import type { NotificationItem } from "@/components/notifications/NotificationsList";
import {
  NOTIFICATIONS_UPDATED_EVENT,
  notifyNotificationsUpdated,
} from "@/lib/notification-events";

export function NotificationsBell() {
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadUnread = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/unread-count", {
        cache: "no-store",
      });
      if (res.ok) {
        const data: { count: number } = await res.json();
        setUnreadCount(data.count);
      }
    } catch {
      // Ignore transient network / HMR failures.
    }
  }, []);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (res.ok) {
        const data: NotificationItem[] = await res.json();
        setItems(data.slice(0, 5));
        setUnreadCount(data.filter((n) => !n.read).length);
      }
    } catch {
      // Ignore transient network / HMR failures.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    void loadUnread();
    const interval = setInterval(() => void loadUnread(), 60_000);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, loadUnread);
    return () => {
      clearInterval(interval);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, loadUnread);
    };
  }, [mounted, loadUnread]);

  useEffect(() => {
    if (open) void loadPreview();
  }, [open, loadPreview]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    });
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    notifyNotificationsUpdated();
  }

  const triggerButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Notifications"
      className="relative h-10 w-10 rounded-md"
      type="button"
    >
      <Bell className="h-5 w-5 text-ink" />
      {unreadCount > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold text-white ring-2 ring-canvas">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </Button>
  );

  // Defer Radix dropdown until after mount to avoid SSR/client useId mismatch.
  if (!mounted) {
    return triggerButton;
  }

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[340px] overflow-hidden rounded-lg border-border p-0"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <p className="text-sm font-medium text-ink">Notifications</p>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-ink"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>

        <div className="max-h-[320px] overflow-y-auto">
          {loading && items.length === 0 ? (
            <div className="space-y-3 px-4 py-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse space-y-2">
                  <div className="h-3 w-2/3 rounded bg-secondary" />
                  <div className="h-2.5 w-full rounded bg-secondary/70" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-12 text-center">
              <BellOff className="mb-2 h-5 w-5 text-muted-foreground/60" />
              <p className="text-sm text-ink">No notifications</p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {items.map((n) => (
                <li key={n.id} className="px-3.5 py-2.5 hover:bg-canvas-soft">
                  <div className="flex items-start gap-2">
                    <span className="mt-1 w-1.5 shrink-0">
                      {!n.read && (
                        <span className="block h-1.5 w-1.5 rounded-full bg-red-500" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-[12px] leading-snug text-ink",
                          !n.read && "font-medium",
                        )}
                      >
                        {n.title}
                        {!n.read && (
                          <span className="ml-1.5 text-[10px] font-medium text-red-500">
                            New
                          </span>
                        )}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-body">
                        {n.message}
                      </p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">
                        {formatDateTime(n.createdAt)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-border px-4 py-2.5">
          <Link
            href="/notifications"
            onClick={() => setOpen(false)}
            className="block text-center text-xs font-medium text-primary hover:underline"
          >
            View all notifications
          </Link>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
