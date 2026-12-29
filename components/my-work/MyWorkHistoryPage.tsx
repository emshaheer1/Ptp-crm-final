"use client";

import { WorkHistoryActionType } from "@prisma/client";
import { format, isToday, isYesterday } from "date-fns";
import {
  ArrowRightLeft,
  Circle,
  FilePlus2,
  History,
  Pencil,
  StickyNote,
  Trash2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { PageHeader } from "@/components/ui/page-header";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DownloadTablePdfButton } from "@/components/ui/table-toolbar";
import { TableSearchBar } from "@/components/ui/table-search";
import { invalidatePageCache } from "@/lib/page-cache";
import { MY_WORK_SUMMARY_CACHE_KEY } from "@/lib/my-work";
import { cn } from "@/lib/utils";
import { MyWorkSummary } from "@/components/my-work/MyWorkSummary";
import {
  MyWorkEmptyState,
  MyWorkFlash,
  MyWorkLoadingList,
} from "@/components/my-work/my-work-ui";

type Entry = {
  id: string;
  actionType: WorkHistoryActionType;
  actionDescription: string;
  entityType: string | null;
  entityId: string | null;
  entityName: string | null;
  entityPath: string | null;
  metadata: { from?: string; to?: string } | null;
  createdAt: string;
};

type HistoryResponse = {
  entries: Entry[];
  nextCursor: string | null;
  hasMore: boolean;
};

const RANGES = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "all", label: "All time" },
] as const;

const ACTION_FILTERS = [
  { value: "all", label: "All actions" },
  { value: WorkHistoryActionType.CREATED, label: "Created" },
  { value: WorkHistoryActionType.UPDATED, label: "Updated" },
  { value: WorkHistoryActionType.DELETED, label: "Deleted" },
  { value: WorkHistoryActionType.STATUS_CHANGED, label: "Status changed" },
  { value: WorkHistoryActionType.NOTES, label: "Notes" },
  { value: WorkHistoryActionType.OTHER, label: "Other" },
] as const;

const ACTION_STYLE: Record<
  WorkHistoryActionType,
  { icon: LucideIcon; well: string; label: string }
> = {
  CREATED: {
    icon: FilePlus2,
    well: "bg-emerald-50 text-emerald-700",
    label: "Created",
  },
  UPDATED: {
    icon: Pencil,
    well: "bg-primary/10 text-primary",
    label: "Updated",
  },
  DELETED: {
    icon: Trash2,
    well: "bg-destructive/10 text-destructive",
    label: "Deleted",
  },
  STATUS_CHANGED: {
    icon: ArrowRightLeft,
    well: "bg-amber-50 text-amber-700",
    label: "Status",
  },
  NOTES: {
    icon: StickyNote,
    well: "bg-warning/15 text-warning",
    label: "Notes",
  },
  OTHER: {
    icon: Circle,
    well: "bg-slate-100 text-slate-600",
    label: "Other",
  },
};

function dayLabel(value: string) {
  const date = new Date(value);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEEE, MMM d, yyyy");
}

function statusLabel(value?: string) {
  if (!value) return value;
  return value.charAt(0) + value.slice(1).toLowerCase();
}

export function MyWorkHistoryPage() {
  const confirm = useConfirm();
  const [range, setRange] = useState<(typeof RANGES)[number]["value"]>("today");
  const [actionType, setActionType] = useState("all");
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (range !== "all") params.set("range", range);
    if (actionType !== "all") params.set("actionType", actionType);
    if (search.trim()) params.set("search", search.trim());
    return params.toString();
  }, [range, actionType, search]);

  const load = useCallback(
    async (cursor?: string | null) => {
      const params = new URLSearchParams(query);
      if (cursor) params.set("cursor", cursor);
      const res = await fetch(`/api/my-work/history${params.toString() ? `?${params}` : ""}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      return (await res.json()) as HistoryResponse;
    },
    [query],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const handle = window.setTimeout(() => {
      void load().then((data) => {
        if (cancelled || !data) return;
        setEntries(data.entries);
        setNextCursor(data.nextCursor);
        setHasMore(data.hasMore);
        setLoading(false);
      });
    }, search ? 250 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [load, search]);

  async function loadMore() {
    if (!nextCursor) return;
    setLoadingMore(true);
    const data = await load(nextCursor);
    if (data) {
      setEntries((current) => [...current, ...data.entries]);
      setNextCursor(data.nextCursor);
      setHasMore(data.hasMore);
    }
    setLoadingMore(false);
  }

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear work history?",
      description:
        "Enter the PIN to permanently remove your personal work history. This cannot be undone.",
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch("/api/my-work/history", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok) {
      setError("Could not clear work history. Check the PIN and try again.");
      return;
    }
    setEntries([]);
    setNextCursor(null);
    setHasMore(false);
    setError("");
    setMessage("Work history cleared");
    window.setTimeout(() => setMessage(""), 2800);
    invalidatePageCache(MY_WORK_SUMMARY_CACHE_KEY);
  }

  const pdfColumns = useMemo(
    () => [
      {
        header: "Date",
        cell: (entry: Entry) => format(new Date(entry.createdAt), "MMM d, yyyy h:mm a"),
      },
      { header: "Action", cell: (entry: Entry) => entry.actionDescription },
      { header: "Name", cell: (entry: Entry) => entry.entityName ?? "" },
      { header: "Type", cell: (entry: Entry) => entry.actionType.replace(/_/g, " ") },
    ],
    [],
  );

  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of entries) {
      const key = format(new Date(entry.createdAt), "yyyy-MM-dd");
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [entries]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="My Work History"
        description="A private timeline of CRM work you performed. This is not the admin Activity Log."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DownloadTablePdfButton
              title="My Work History"
              pdfColumns={pdfColumns}
              pdfRows={entries}
            />
            <Button
              variant="destructive"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => void clearAll()}
              disabled={entries.length === 0}
            >
              <Trash2 className="h-3 w-3" />
              Clear all
            </Button>
          </div>
        }
      />

      <MyWorkSummary />

      <div className="table-toolbar-wrap !mb-0">
        <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-2.5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
          <TableSearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search activity"
            className="w-full sm:max-w-md"
          />
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground sm:inline">
                Period
              </span>
              <Select
                value={range}
                onValueChange={(value) => setRange(value as (typeof RANGES)[number]["value"])}
              >
                <SelectTrigger className="h-8 w-[148px] text-[12px]" aria-label="Filter by period">
                  <SelectValue placeholder="Period" />
                </SelectTrigger>
                <SelectContent>
                  {RANGES.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="hidden text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground sm:inline">
                Action
              </span>
              <Select value={actionType} onValueChange={setActionType}>
                <SelectTrigger className="h-8 w-[168px] text-[12px]" aria-label="Filter by action">
                  <SelectValue placeholder="Action type" />
                </SelectTrigger>
                <SelectContent>
                  {ACTION_FILTERS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      <MyWorkFlash message={message} error={error} />

      {loading ? (
        <MyWorkLoadingList rows={6} />
      ) : entries.length === 0 ? (
        <div className="panel-card">
          <MyWorkEmptyState
            icon={History}
            title="No work history yet"
            description="Client updates, notes, and other CRM actions you take will appear here as a private timeline."
          />
        </div>
      ) : (
        <div className="panel-card overflow-hidden">
          {groups.map(([day, items], groupIndex) => (
            <section key={day} className={cn(groupIndex > 0 && "border-t border-border")}>
              <div className="border-b border-border bg-canvas-soft/80 px-3.5 py-1.5">
                <h2 className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {dayLabel(items[0]!.createdAt)}
                </h2>
              </div>
              <ul className="divide-y divide-border">
                {items.map((entry) => {
                  const meta = entry.metadata;
                  const style = ACTION_STYLE[entry.actionType];
                  const Icon = style.icon;
                  return (
                    <li key={entry.id} className="flex items-start gap-2.5 px-3.5 py-2.5">
                      <p className="mt-1 w-14 shrink-0 text-[10.5px] tabular-nums text-muted-foreground">
                        {format(new Date(entry.createdAt), "h:mm a")}
                      </p>
                      <span
                        className={cn(
                          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md",
                          style.well,
                        )}
                      >
                        <Icon className="h-3 w-3" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-medium leading-snug text-ink">
                          {entry.actionDescription}
                        </p>
                        {entry.entityName ? (
                          <p className="mt-0.5 text-[11.5px] text-body">{entry.entityName}</p>
                        ) : null}
                        {entry.actionType === WorkHistoryActionType.STATUS_CHANGED &&
                        meta?.from &&
                        meta?.to ? (
                          <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                            {statusLabel(meta.from)}
                            <span className="mx-1.5 text-hairline-strong">→</span>
                            {statusLabel(meta.to)}
                          </p>
                        ) : null}
                      </div>
                      <span className="hidden shrink-0 rounded-full bg-secondary px-1.5 py-px text-[9.5px] font-medium uppercase tracking-wide text-muted-foreground sm:inline">
                        {style.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {hasMore ? (
            <div className="flex justify-center border-t border-border bg-canvas-soft/50 py-3">
              <Button
                variant="outline"
                size="sm"
                className="h-8 px-3 text-xs"
                onClick={() => void loadMore()}
                disabled={loadingMore}
              >
                {loadingMore ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
