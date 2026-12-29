"use client";

import { FormEvent, useMemo, useState } from "react";
import { CalendarDays, CalendarRange, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-provider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
} from "@/components/ui/table";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import {
  DEADLINE_CALENDAR_CATEGORIES,
  DEADLINE_CALENDAR_CATEGORY_LABELS,
  DEADLINE_CALENDAR_YEARS,
  deadlineCalendarCacheKey,
  deadlineCalendarStats,
  formatDeadlineCalendarDate,
  getDeadlineCalendarItems,
  groupDeadlineCalendarByMonth,
  type DeadlineCalendarCategory,
  type DeadlineCalendarItem,
  type DeadlineCalendarYear,
} from "@/lib/deadline-calendar";
import { holidayWeekday } from "@/lib/holidays";
import { DEFAULT_DEADLINE_YEAR, isDeadlineYear } from "@/lib/workflow-years";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { cn } from "@/lib/utils";

const CATEGORY_STYLE: Record<
  DeadlineCalendarCategory,
  { chip: string; cell: string; tip: string; text: string }
> = {
  individual: {
    chip: "font-medium text-sky-600",
    cell: "bg-sky-600 text-white",
    tip: "bg-sky-700 text-white",
    text: "text-sky-600",
  },
  business: {
    chip: "font-medium text-emerald-600",
    cell: "bg-emerald-600 text-white",
    tip: "bg-emerald-700 text-white",
    text: "text-emerald-600",
  },
  payroll: {
    chip: "font-medium text-amber-600",
    cell: "bg-amber-500 text-white",
    tip: "bg-amber-600 text-white",
    text: "text-amber-600",
  },
  custom: {
    chip: "font-medium text-violet-600",
    cell: "bg-violet-600 text-white",
    tip: "bg-violet-700 text-white",
    text: "text-violet-600",
  },
};

type CalendarPayload = {
  year: number;
  items: DeadlineCalendarItem[];
};

type DeadlineForm = {
  name: string;
  date: string;
  category: DeadlineCalendarCategory;
};

const EMPTY_FORM: DeadlineForm = {
  name: "",
  date: "",
  category: "custom",
};

function todayIso() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function YearTabs({
  value,
  onChange,
}: {
  value: DeadlineCalendarYear;
  onChange: (year: DeadlineCalendarYear) => void;
}) {
  return (
    <div
      className="inline-flex flex-wrap rounded-lg border border-border bg-slate-50 p-1"
      role="tablist"
      aria-label="Deadline calendar year"
    >
      {DEADLINE_CALENDAR_YEARS.map((year) => {
        const active = year === value;
        return (
          <button
            key={year}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(year)}
            className={cn(
              "rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-body hover:bg-white hover:text-ink",
            )}
          >
            {year}
          </button>
        );
      })}
    </div>
  );
}

function YearGlance({
  year,
  items,
}: {
  year: number;
  items: DeadlineCalendarItem[];
}) {
  const today = todayIso();
  const byDay = useMemo(() => {
    const map = new Map<string, DeadlineCalendarItem[]>();
    for (const item of items) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [items]);

  return (
    <div className="grid gap-3 overflow-visible sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 12 }, (_, monthIndex) => {
        const firstWeekday = new Date(year, monthIndex, 1).getDay();
        const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
        const monthLabel = new Date(year, monthIndex, 1).toLocaleString("en-US", {
          month: "long",
        });
        const cells = [
          ...Array.from({ length: firstWeekday }, () => null),
          ...Array.from({ length: daysInMonth }, (_, day) => day + 1),
        ];

        return (
          <div
            key={monthIndex}
            className="overflow-visible rounded-lg border border-border bg-white p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[12px] font-semibold text-ink">{monthLabel}</p>
              <a
                href={`#deadline-month-${monthIndex + 1}`}
                className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground hover:text-primary"
              >
                List
              </a>
            </div>
            <div className="mb-1 grid grid-cols-7 gap-px text-center text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
              {["S", "M", "T", "W", "T", "F", "S"].map((label, index) => (
                <span key={`${label}-${index}`}>{label}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-px overflow-visible">
              {cells.map((day, index) => {
                if (!day) {
                  return <span key={`pad-${index}`} className="h-7" />;
                }
                const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const matches = byDay.get(iso) ?? [];
                const first = matches[0];
                const categories = new Set(matches.map((item) => item.category));
                const color =
                  categories.size === 1 && first
                    ? CATEGORY_STYLE[first.category]
                    : matches.length > 0
                      ? {
                          cell: "bg-primary text-white",
                          tip: "bg-primary text-white",
                        }
                      : undefined;
                const names = matches.map((item) => item.name).join(" · ");
                const isToday = iso === today;
                return (
                  <div
                    key={iso}
                    className={cn(
                      "relative flex h-7 items-center justify-center",
                      first && "group/deadline z-0 hover:z-50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-[11px]",
                        first
                          ? cn("font-semibold", color?.cell)
                          : isToday
                            ? "font-semibold text-primary"
                            : "text-body",
                      )}
                    >
                      {day}
                    </span>
                    {first ? (
                      <span
                        className={cn(
                          "pointer-events-none absolute left-1/2 top-[calc(100%+4px)] z-50 hidden w-max max-w-[240px] -translate-x-1/2 rounded-md px-2 py-1 text-center text-[11px] font-semibold leading-snug shadow-lg group-hover/deadline:block",
                          color?.tip,
                        )}
                      >
                        {names}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function DeadlineCalendarPage() {
  const confirm = useConfirm();
  const [year, setYear] = useState<DeadlineCalendarYear>(DEFAULT_DEADLINE_YEAR);
  const [category, setCategory] = useState<"all" | DeadlineCalendarCategory>("all");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<DeadlineCalendarItem | null>(null);
  const [form, setForm] = useState<DeadlineForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { data, refresh } = useCachedFetch<CalendarPayload>({
    cacheKey: deadlineCalendarCacheKey(year),
    url: `/api/workflow/deadline-calendar?year=${year}`,
  });

  const items = useMemo(() => {
    if (data?.items) return data.items;
    return getDeadlineCalendarItems(year);
  }, [data?.items, year]);

  const scoped = useMemo(
    () =>
      category === "all"
        ? items
        : items.filter((item) => item.category === category),
    [items, category],
  );

  const filtered = useMemo(() => {
    const rows = scoped.filter((item) =>
      matchesTableSearch(search, [
        item.name,
        item.categoryLabel,
        item.date,
        item.day,
        item.status,
        item.when,
        formatDeadlineCalendarDate(item.date),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (item) => rowTime(item.date));
  }, [scoped, search, tableOrder]);

  const groups = useMemo(() => groupDeadlineCalendarByMonth(filtered), [filtered]);
  const stats = useMemo(() => deadlineCalendarStats(scoped), [scoped]);
  const previewDay = form.date ? holidayWeekday(form.date) : "—";

  const pdfColumns = [
    {
      header: "Type",
      cell: (row: DeadlineCalendarItem) => row.categoryLabel,
    },
    { header: "Deadline", cell: (row: DeadlineCalendarItem) => row.name },
    {
      header: "Date",
      cell: (row: DeadlineCalendarItem) => formatDeadlineCalendarDate(row.date),
    },
    { header: "Day", cell: (row: DeadlineCalendarItem) => row.day },
    { header: "Status", cell: (row: DeadlineCalendarItem) => row.status },
  ];

  function openCreate() {
    setEditing(null);
    setForm({ name: "", date: `${year}-01-01`, category: "custom" });
    setError("");
    setDialogOpen(true);
  }

  function openEdit(item: DeadlineCalendarItem) {
    if (!item.custom) return;
    setEditing(item);
    setForm({ name: item.name, date: item.date, category: item.category });
    setError("");
    setDialogOpen(true);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim() || !form.date) return;

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/workflow/deadline-calendar", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...form } : form),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof payload.error === "string"
            ? payload.error
            : "Could not save this deadline.",
        );
        return;
      }
      setDialogOpen(false);
      const savedYear = Number(String(form.date).slice(0, 4));
      if (isDeadlineYear(savedYear) && savedYear !== year) {
        setYear(savedYear);
      }
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: DeadlineCalendarItem) {
    if (!item.custom) return;
    const ok = await confirm({
      action: "delete",
      title: "Remove deadline?",
      description: `"${item.name}" will be removed from the calendar.`,
    });
    if (!ok) return;

    const res = await fetch("/api/workflow/deadline-calendar", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    });
    if (res.ok) await refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="page-title">Deadline Calendar</h1>
          <p className="page-subtitle">
            Recurring individual, business, and payroll filing dates for {year}.
            Anyone on the team can add extra deadlines.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <YearTabs
            value={year}
            onChange={(next) => {
              setYear(next);
              setSearch("");
            }}
          />
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add deadline
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory("all")}
          className={cn(
            "rounded-md border px-3 py-1 text-[12px] font-medium transition-colors",
            category === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100",
          )}
        >
          All types
        </button>
        {DEADLINE_CALENDAR_CATEGORIES.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setCategory(value)}
            className={cn(
              "rounded-md border px-3 py-1 text-[12px] font-medium transition-colors",
              category === value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100",
            )}
          >
            {DEADLINE_CALENDAR_CATEGORY_LABELS[value]}
          </button>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-sky-700">
              <CalendarRange className="h-3.5 w-3.5" />
              Next deadline
            </div>
            {stats.next ? (
              <>
                <p className="mt-2 text-[15px] font-semibold text-ink">{stats.next.name}</p>
                <p className="mt-1 text-[12px] text-body">
                  {stats.next.day}, {formatDeadlineCalendarDate(stats.next.date)}
                </p>
                <p className={cn("mt-2 text-[12px] font-semibold", CATEGORY_STYLE[stats.next.category].text)}>
                  {stats.next.when}
                </p>
              </>
            ) : (
              <p className="mt-3 text-[13px] text-muted-foreground">
                No upcoming deadlines remain in {year}.
              </p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Upcoming
            </p>
            <p className="mt-1 text-[16px] font-semibold text-ink">{stats.upcoming}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">Still ahead this year</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Today
            </p>
            <p className="mt-1 text-[16px] font-semibold text-[#1b5c40]">{stats.today}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">Due today</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Past
            </p>
            <p className="mt-1 text-[16px] font-semibold text-ink">{stats.past}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {stats.total} deadlines in {year}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-visible">
        <CardContent className="overflow-visible p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-[14px] font-semibold text-ink">{year} at a glance</h2>
          </div>
          <YearGlance year={year} items={scoped} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`Deadline Calendar ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filtered}
            pdfFilename={`deadline-calendar-${year}.pdf`}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search deadline, type, date, or status"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="table-header-brand-cell min-w-[120px]">Type</TableHead>
                <TableHead className="table-header-brand-cell min-w-[240px]">Deadline</TableHead>
                <TableHead className="table-header-brand-cell min-w-[160px]">Date</TableHead>
                <TableHead className="table-header-brand-cell min-w-[120px]">Day</TableHead>
                <TableHead className="table-header-brand-cell min-w-[160px]">Status</TableHead>
                <TableHead className="table-header-brand-cell w-[88px]" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((group) => (
                <DeadlineMonthRows
                  key={group.month}
                  group={group}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              ))}
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6}>
                    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                      <CalendarDays className="h-8 w-8 text-slate-300" />
                      <p className="text-[13px] text-slate-500">
                        No deadlines match this search.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit deadline" : "Add deadline"}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSave}>
            <div className="space-y-2">
              <Label htmlFor="deadline-name">Deadline name</Label>
              <Input
                id="deadline-name"
                value={form.name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="e.g. Client document due"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="deadline-date">Date</Label>
              <Input
                id="deadline-date"
                type="date"
                min="2024-01-01"
                max="2030-12-31"
                value={form.date}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, date: event.target.value }))
                }
                required
              />
              <p className="text-[12px] text-muted-foreground">
                Day: <span className="font-medium text-ink">{previewDay}</span>
              </p>
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select
                value={form.category}
                onValueChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    category: value as DeadlineCalendarCategory,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DEADLINE_CALENDAR_CATEGORIES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {DEADLINE_CALENDAR_CATEGORY_LABELS[value]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {error ? <p className="text-[12px] text-red-600">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {editing ? "Save changes" : "Add deadline"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DeadlineMonthRows({
  group,
  onEdit,
  onDelete,
}: {
  group: { month: number; monthLabel: string; items: DeadlineCalendarItem[] };
  onEdit: (item: DeadlineCalendarItem) => void;
  onDelete: (item: DeadlineCalendarItem) => void;
}) {
  return (
    <>
      <TableRow className="hover:bg-transparent">
        <TableCell
          colSpan={6}
          id={`deadline-month-${group.month}`}
          className="bg-slate-50 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500"
        >
          {group.monthLabel}
        </TableCell>
      </TableRow>
      {group.items.map((item) => (
        <TableRow key={item.id}>
          <TableCell>
            <span className={cn("text-[12px]", CATEGORY_STYLE[item.category].chip)}>
              {item.categoryLabel}
            </span>
          </TableCell>
          <TableCell className="font-medium text-ink">{item.name}</TableCell>
          <TableCell className="whitespace-nowrap">
            {formatDeadlineCalendarDate(item.date)}
          </TableCell>
          <TableCell>{item.day}</TableCell>
          <TableCell>
            <div className="flex flex-col gap-0.5">
              <StatusCell value={item.status} />
              <span className="text-[11px] text-muted-foreground">{item.when}</span>
            </div>
          </TableCell>
          <TableCell>
            {item.custom ? (
              <div className="flex gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => onEdit(item)}
                  aria-label={`Edit ${item.name}`}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-red-600"
                  onClick={() => onDelete(item)}
                  aria-label={`Delete ${item.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ) : null}
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}
