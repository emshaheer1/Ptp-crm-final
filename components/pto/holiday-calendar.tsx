"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  CalendarDays,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useSession } from "next-auth/react";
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
import { InlineTableLoader } from "@/components/ui/loading";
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
  DEFAULT_HOLIDAY_YEAR,
  HOLIDAY_YEARS,
  enrichHoliday,
  formatHolidayDate,
  groupHolidaysByMonth,
  holidayCalendarCacheKey,
  holidayStats,
  holidayWeekday,
  type HolidayView,
  type HolidayYear,
} from "@/lib/holidays";
import { canEditHolidayCalendar } from "@/lib/permissions";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { cn } from "@/lib/utils";

type HolidayPayload = {
  year: number;
  holidays: HolidayView[];
  canEdit?: boolean;
};

type HolidayForm = {
  name: string;
  date: string;
};

const EMPTY_FORM: HolidayForm = { name: "", date: "" };

const HOLIDAY_PALETTE = [
  { cell: "bg-rose-500 text-white", tip: "bg-rose-600 text-white" },
  { cell: "bg-sky-500 text-white", tip: "bg-sky-600 text-white" },
  { cell: "bg-emerald-500 text-white", tip: "bg-emerald-600 text-white" },
  { cell: "bg-amber-500 text-white", tip: "bg-amber-600 text-white" },
  { cell: "bg-violet-500 text-white", tip: "bg-violet-600 text-white" },
  { cell: "bg-orange-500 text-white", tip: "bg-orange-600 text-white" },
  { cell: "bg-teal-500 text-white", tip: "bg-teal-600 text-white" },
  { cell: "bg-fuchsia-500 text-white", tip: "bg-fuchsia-600 text-white" },
  { cell: "bg-indigo-500 text-white", tip: "bg-indigo-600 text-white" },
  { cell: "bg-lime-600 text-white", tip: "bg-lime-700 text-white" },
  { cell: "bg-cyan-500 text-white", tip: "bg-cyan-600 text-white" },
  { cell: "bg-pink-500 text-white", tip: "bg-pink-600 text-white" },
] as const;

function paletteForIndex(index: number) {
  return HOLIDAY_PALETTE[index % HOLIDAY_PALETTE.length]!;
}

function YearTabs({
  value,
  onChange,
}: {
  value: HolidayYear;
  onChange: (year: HolidayYear) => void;
}) {
  return (
    <div
      className="inline-flex rounded-lg border border-border bg-slate-50 p-1"
      role="tablist"
      aria-label="Holiday year"
    >
      {HOLIDAY_YEARS.map((year) => {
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
  holidays,
}: {
  year: number;
  holidays: HolidayView[];
}) {
  const byDay = useMemo(() => {
    const map = new Map<string, HolidayView[]>();
    for (const holiday of holidays) {
      const list = map.get(holiday.date) ?? [];
      list.push(holiday);
      map.set(holiday.date, list);
    }
    return map;
  }, [holidays]);

  const colorByName = useMemo(() => {
    const map = new Map<string, (typeof HOLIDAY_PALETTE)[number]>();
    for (const holiday of holidays) {
      if (!map.has(holiday.name)) {
        map.set(holiday.name, paletteForIndex(map.size));
      }
    }
    return map;
  }, [holidays]);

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
                href={`#holiday-month-${monthIndex + 1}`}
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
                const color = first ? colorByName.get(first.name) : undefined;
                const names = matches.map((item) => item.name).join(" · ");
                return (
                  <div
                    key={iso}
                    className={cn(
                      "relative flex h-7 items-center justify-center",
                      first && "group/holiday z-0 hover:z-50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-6 w-6 items-center justify-center rounded-full text-[11px]",
                        first
                          ? cn("font-semibold", color?.cell)
                          : "text-body",
                      )}
                    >
                      {day}
                    </span>
                    {first ? (
                      <span
                        className={cn(
                          "pointer-events-none absolute left-1/2 top-[calc(100%+4px)] z-50 hidden w-max max-w-[220px] -translate-x-1/2 rounded-md px-2 py-1 text-center text-[11px] font-semibold leading-snug shadow-lg group-hover/holiday:block",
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

export function HolidayCalendar() {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const role = session?.user?.role;
  const sessionCanEdit = !!role && canEditHolidayCalendar(role);

  const [year, setYear] = useState<HolidayYear>(DEFAULT_HOLIDAY_YEAR);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<HolidayView | null>(null);
  const [form, setForm] = useState<HolidayForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const { data, loading, refresh } = useCachedFetch<HolidayPayload>({
    cacheKey: holidayCalendarCacheKey(year),
    url: `/api/pto-sheet/holidays?year=${year}`,
  });

  const canEdit = data?.canEdit ?? sessionCanEdit;
  const holidays = useMemo(
    () => (data?.holidays ?? []).map((holiday) => enrichHoliday(holiday)),
    [data?.holidays],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const rows = !query
      ? holidays
      : holidays.filter((holiday) =>
          [holiday.name, holiday.date, holiday.day, holiday.status, holiday.when, formatHolidayDate(holiday.date)]
            .join(" ")
            .toLowerCase()
            .includes(query),
        );
    return sortRowsByOrder(rows, tableOrder, (holiday) => rowTime(holiday.date));
  }, [holidays, search, tableOrder]);

  const groups = useMemo(() => groupHolidaysByMonth(filtered), [filtered]);
  const stats = useMemo(() => holidayStats(holidays), [holidays]);

  const pdfColumns = [
    { header: "Holiday", cell: (row: HolidayView) => row.name },
    { header: "Date", cell: (row: HolidayView) => formatHolidayDate(row.date) },
    { header: "Day", cell: (row: HolidayView) => row.day },
    { header: "Status", cell: (row: HolidayView) => row.status },
    { header: "When", cell: (row: HolidayView) => row.when },
  ];

  function openCreate() {
    setEditing(null);
    setForm({ name: "", date: `${year}-01-01` });
    setError("");
    setDialogOpen(true);
  }

  function openEdit(holiday: HolidayView) {
    setEditing(holiday);
    setForm({ name: holiday.name, date: holiday.date });
    setError("");
    setDialogOpen(true);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || !form.name.trim() || !form.date) return;

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/pto-sheet/holidays", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editing ? { id: editing.id, ...form } : form,
        ),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof payload.error === "string"
            ? payload.error
            : "Could not save this holiday.",
        );
        return;
      }
      setDialogOpen(false);
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(holiday: HolidayView) {
    if (!canEdit) return;
    const ok = await confirm({
      action: "delete",
      title: "Remove holiday?",
      description: `"${holiday.name}" will be removed from the ${holiday.year} calendar.`,
    });
    if (!ok) return;

    const res = await fetch("/api/pto-sheet/holidays", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: holiday.id }),
    });
    if (res.ok) await refresh();
  }

  const previewDay = form.date ? holidayWeekday(form.date) : "—";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="page-title">Holiday Calendar</h1>
          <p className="page-subtitle">
            {canEdit
              ? `Office holidays for ${year}. Employees can view this calendar; only Admin and Manager can edit it.`
              : `Office holidays for ${year}. This calendar is view-only.`}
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
          {canEdit ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add holiday
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-sky-700">
              <Sparkles className="h-3.5 w-3.5" />
              Next holiday
            </div>
            {stats.next ? (
              <>
                <p className="mt-2 text-[15px] font-semibold text-ink">{stats.next.name}</p>
                <p className="mt-1 text-[12px] text-body">
                  {stats.next.day}, {formatHolidayDate(stats.next.date)}
                </p>
                <p className="mt-2 text-[12px] font-semibold text-sky-700">{stats.next.when}</p>
              </>
            ) : (
              <p className="mt-3 text-[13px] text-muted-foreground">
                No upcoming holidays remain in {year}.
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
            <p className="mt-1 text-[12px] text-muted-foreground">Observed today</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Past
            </p>
            <p className="mt-1 text-[16px] font-semibold text-ink">{stats.past}</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {stats.total} holidays in {year}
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
          <YearGlance year={year} holidays={holidays} />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`Holiday Calendar ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filtered}
            pdfFilename={`holiday-calendar-${year}.pdf`}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search holiday, date, day, or status"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="table-header-brand-cell min-w-[220px]">Holiday</TableHead>
                <TableHead className="table-header-brand-cell min-w-[160px]">Date</TableHead>
                <TableHead className="table-header-brand-cell min-w-[120px]">Day</TableHead>
                <TableHead className="table-header-brand-cell min-w-[180px]">Status</TableHead>
                {canEdit ? (
                  <TableHead className="table-header-brand-cell w-[88px]" />
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && holidays.length === 0 ? (
                <InlineTableLoader
                  colSpan={canEdit ? 5 : 4}
                  message="Loading holiday calendar..."
                />
              ) : (
                groups.map((group) => (
                  <HolidayMonthRows
                    key={group.month}
                    group={group}
                    canEdit={canEdit}
                    onEdit={openEdit}
                    onDelete={handleDelete}
                  />
                ))
              )}
              {!loading && filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canEdit ? 5 : 4}>
                    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                      <CalendarDays className="h-8 w-8 text-slate-300" />
                      <p className="text-[13px] text-slate-500">
                        {holidays.length === 0
                          ? `No holidays in ${year} yet.`
                          : "No holidays match this search."}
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
            <DialogTitle>{editing ? "Edit holiday" : "Add holiday"}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={handleSave}>
            <div className="space-y-2">
              <Label htmlFor="holiday-name">Holiday name</Label>
              <Input
                id="holiday-name"
                value={form.name}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Independence Day"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="holiday-date">Date</Label>
              <Input
                id="holiday-date"
                type="date"
                min={`${year}-01-01`}
                max={`${year}-12-31`}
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
            {error ? <p className="text-[12px] text-red-600">{error}</p> : null}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {editing ? "Save changes" : "Add holiday"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function HolidayMonthRows({
  group,
  canEdit,
  onEdit,
  onDelete,
}: {
  group: { month: number; monthLabel: string; holidays: HolidayView[] };
  canEdit: boolean;
  onEdit: (holiday: HolidayView) => void;
  onDelete: (holiday: HolidayView) => void;
}) {
  return (
    <>
      <TableRow className="hover:bg-transparent">
        <TableCell
          colSpan={canEdit ? 5 : 4}
          id={`holiday-month-${group.month}`}
          className="bg-slate-50 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500"
        >
          {group.monthLabel}
        </TableCell>
      </TableRow>
      {group.holidays.map((holiday) => (
        <TableRow key={holiday.id}>
          <TableCell className="font-medium text-ink">{holiday.name}</TableCell>
          <TableCell className="whitespace-nowrap">{formatHolidayDate(holiday.date)}</TableCell>
          <TableCell>{holiday.day}</TableCell>
          <TableCell>
            <div className="flex flex-col gap-0.5">
              <StatusCell value={holiday.status} />
              <span className="text-[11px] text-muted-foreground">{holiday.when}</span>
            </div>
          </TableCell>
          {canEdit ? (
            <TableCell>
              <div className="flex gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={`Edit ${holiday.name}`}
                  onClick={() => onEdit(holiday)}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="text-red-600"
                  aria-label={`Delete ${holiday.name}`}
                  onClick={() => onDelete(holiday)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </TableCell>
          ) : null}
        </TableRow>
      ))}
    </>
  );
}
