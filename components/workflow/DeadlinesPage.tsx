"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, CalendarOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusCell } from "@/components/ui/status-cell";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableNameClassName,
} from "@/components/ui/table";
import { InlineTableLoader } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { WorkStatusSelect } from "@/components/workflow/WorkStatusSelect";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import {
  workStatusToEnum,
  type DeadlineWorkStatusLabel,
} from "@/lib/deadline-work-shared";
import {
  FIRM_DEADLINE_KIND_LABELS,
  FIRM_DEADLINE_KINDS,
  deadlineStatusFromDueDate,
  type FirmDeadline,
  type FirmDeadlineKind,
  type FirmDeadlineStatus,
} from "@/lib/firm-deadlines";
import { notifyNotificationsUpdated } from "@/lib/notification-events";
import { invalidateDeadlinePageCache } from "@/lib/page-cache";
import { dueCalendarDate, parseFlexibleDate, todayCalendarDate } from "@/lib/due-dates";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { matchesTableSearch } from "@/lib/table-search";
import { tableStatusClassName } from "@/lib/table-status";
import { formatDate } from "@/lib/utils";
import {
  DEADLINE_YEARS,
  DEFAULT_DEADLINE_YEAR,
  deadlineCacheKey,
  type DeadlineYear,
} from "@/lib/workflow-years";

const RANGE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "this-week", label: "This week" },
  { value: "this-month", label: "This month" },
  { value: "due-soon", label: "Due soon" },
  { value: "overdue", label: "Overdue" },
] as const;

type RangeFilter = (typeof RANGE_OPTIONS)[number]["value"];
type WorkFilter = "all" | "pending" | "completed";

function startOfWeek(today: Date) {
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay());
  return start;
}

function statusFromDueDate(item: FirmDeadline): FirmDeadlineStatus {
  const due = parseFlexibleDate(item.dueDate);
  return due ? deadlineStatusFromDueDate(due) : item.status;
}

function matchesRange(item: FirmDeadline, range: RangeFilter) {
  if (range === "all") return true;

  const status = statusFromDueDate(item);
  if (range === "upcoming") return status === "Upcoming";
  if (range === "due-soon") return status === "Due soon";
  if (range === "overdue") return status === "Overdue";

  const due = parseFlexibleDate(item.dueDate);
  if (!due) return false;
  const day = dueCalendarDate(due);
  const today = todayCalendarDate();

  if (range === "this-month") {
    return (
      day.getFullYear() === today.getFullYear() &&
      day.getMonth() === today.getMonth()
    );
  }

  const weekStart = startOfWeek(today);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);
  return day >= weekStart && day <= weekEnd;
}

export function DeadlinesPage() {
  const router = useRouter();
  const [year, setYear] = useState<DeadlineYear>(DEFAULT_DEADLINE_YEAR);
  const [kind, setKind] = useState<"all" | FirmDeadlineKind>("all");
  const [range, setRange] = useState<RangeFilter>("all");
  const [workFilter, setWorkFilter] = useState<WorkFilter>("pending");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [workOverrides, setWorkOverrides] = useState<
    Record<string, DeadlineWorkStatusLabel>
  >({});

  const { data: items = [], loading, refresh } = useCachedFetch<FirmDeadline[]>({
    cacheKey: deadlineCacheKey(year),
    url: `/api/workflow/deadlines?year=${year}`,
  });

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const rows = useMemo(
    () =>
      items.map((item) => ({
        ...item,
        workStatus: workOverrides[item.id] ?? item.workStatus ?? "Pending",
      })),
    [items, workOverrides],
  );

  const filtered = useMemo(() => {
    const matched = rows.filter((item) => {
      if (kind !== "all" && item.kind !== kind) return false;
      if (!matchesRange(item, range)) return false;
      if (workFilter === "pending" && item.workStatus !== "Pending") return false;
      if (workFilter === "completed" && item.workStatus !== "Completed") return false;
      return matchesTableSearch(search, [
        item.clientName,
        item.kindLabel,
        item.details,
        statusFromDueDate(item),
        item.workStatus,
        formatDate(item.dueDate),
      ]);
    });
    return sortRowsByOrder(matched, tableOrder, (item) => rowTime(item.dueDate));
  }, [rows, kind, range, workFilter, search, tableOrder]);

  const pdfColumns = [
    { header: "Due Date", cell: (item: FirmDeadline) => formatDate(item.dueDate) },
    { header: "Client", cell: (item: FirmDeadline) => item.clientName },
    { header: "Service", cell: (item: FirmDeadline) => item.kindLabel },
    { header: "Details", cell: (item: FirmDeadline) => item.details || "—" },
    { header: "Status", cell: (item: FirmDeadline) => statusFromDueDate(item) },
    { header: "Work status", cell: (item: FirmDeadline) => item.workStatus },
  ];

  async function setWorkStatus(sourceKey: string, status: DeadlineWorkStatusLabel) {
    setWorkOverrides((current) => ({ ...current, [sourceKey]: status }));
    const response = await fetch("/api/workflow/deadlines/work-status", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceKey,
        status: workStatusToEnum(status),
      }),
    });
    if (!response.ok) {
      setWorkOverrides((current) => {
        const next = { ...current };
        delete next[sourceKey];
        return next;
      });
      return;
    }
    invalidateDeadlinePageCache();
    notifyNotificationsUpdated();
  }

  function openItem(href: string) {
    notifyNavigationStart(href);
    router.push(href);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="page-title">Deadlines</h1>
          <p className="page-subtitle">
            Due dates from client services, tasks, and annual reports
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={kind}
            onValueChange={(value) => setKind(value as "all" | FirmDeadlineKind)}
          >
            <SelectTrigger className="w-[170px]" aria-label="Filter by service">
              <SelectValue placeholder="All services" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All services</SelectItem>
              {FIRM_DEADLINE_KINDS.map((value) => (
                <SelectItem key={value} value={value}>
                  {FIRM_DEADLINE_KIND_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={range}
            onValueChange={(value) => setRange(value as RangeFilter)}
          >
            <SelectTrigger className="w-[140px]" aria-label="Filter by date">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RANGE_OPTIONS.map((option) => (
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
            <SelectTrigger className="w-[140px]" aria-label="Filter by work status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All work</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="completed">Completed</SelectItem>
            </SelectContent>
          </Select>
          <WorkflowYearSelect
            value={year}
            onChange={setYear}
            years={DEADLINE_YEARS}
            id="deadline-year"
          />
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`Deadlines ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filtered}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search client, service, or details"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <p className="mb-3 text-xs text-muted-foreground">
            {filtered.length} shown · {items.length} in {year}. Adding a due date
            on a client service record lists it here automatically.
          </p>
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="table-header-brand-cell min-w-[120px]">
                  Due Date
                </TableHead>
                <TableHead className="table-header-brand-cell min-w-[180px]">
                  Client
                </TableHead>
                <TableHead className="table-header-brand-cell min-w-[140px]">
                  Service
                </TableHead>
                <TableHead className="table-header-brand-cell min-w-[180px]">
                  Details
                </TableHead>
                <TableHead className="table-header-brand-cell min-w-[110px]">
                  Status
                </TableHead>
                <TableHead className="table-header-brand-cell min-w-[140px]">
                  Work status
                </TableHead>
                <TableHead className="table-header-brand-cell w-[48px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && items.length === 0 ? (
                <InlineTableLoader
                  colSpan={7}
                  message="Loading deadlines..."
                />
              ) : (
                filtered.map((item) => (
                  <TableRow
                    key={item.id}
                    className="cursor-pointer"
                    onClick={() => openItem(item.href)}
                  >
                    <TableCell className="whitespace-nowrap">
                      <span className={tableStatusClassName(statusFromDueDate(item))}>
                        {formatDate(item.dueDate)}
                      </span>
                    </TableCell>
                    <TableCell className={tableNameClassName}>{item.clientName}</TableCell>
                    <TableCell>{item.kindLabel}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {item.details || "—"}
                    </TableCell>
                    <TableCell>
                      <StatusCell value={statusFromDueDate(item)} />
                    </TableCell>
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <WorkStatusSelect
                        value={item.workStatus}
                        onChange={(status) => void setWorkStatus(item.id, status)}
                      />
                    </TableCell>
                    <TableCell>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    </TableCell>
                  </TableRow>
                ))
              )}
              {!loading && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                      <CalendarOff className="h-8 w-8 text-slate-300" />
                      <p className="text-[13px] text-muted-foreground">
                        {items.length === 0
                          ? `No due dates in ${year} yet. Add a due date on a client service record.`
                          : "No deadlines match these filters."}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
