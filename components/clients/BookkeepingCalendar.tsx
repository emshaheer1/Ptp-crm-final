"use client";

import { Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-provider";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableNameClassName,
} from "@/components/ui/table";
import { TableLoadingRows } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import { isPageCacheFresh, writePageCache } from "@/lib/page-cache";
import {
  defaultServiceYear,
  type WorkflowYear,
} from "@/lib/service-year";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type ClientRow = { id: string; name: string };
type CalendarPayload = { clients: ClientRow[]; completed: string[]; year?: number };

export function BookkeepingCalendar({
  clientId,
  clientName,
  year: yearProp,
  onYearChange,
}: {
  clientId: string;
  clientName: string;
  year?: WorkflowYear;
  onYearChange?: (year: WorkflowYear) => void;
}) {
  const confirm = useConfirm();
  const [internalYear, setInternalYear] = useState<WorkflowYear>(defaultServiceYear);
  const year = yearProp ?? internalYear;
  const setYear = onYearChange ?? setInternalYear;
  const cacheKey = `bookkeeping:calendar:${year}:${clientId}`;
  const cached = usePageCacheSnapshot<CalendarPayload>(cacheKey);
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [completed, setCompleted] = useState<Set<string> | null>(null);
  const [loading, setLoading] = useState(false);

  const displayClients =
    clients ??
    cached?.clients ??
    [{ id: clientId, name: clientName }];
  const displayCompleted = completed ?? new Set(cached?.completed ?? []);

  async function load(selectedYear: number) {
    setLoading(true);
    const params = new URLSearchParams({ year: String(selectedYear), clientId });
    const res = await fetch(`/api/bookkeeping/calendar?${params.toString()}`);
    if (res.ok) {
      const data: CalendarPayload = await res.json();
      const nextKey = `bookkeeping:calendar:${selectedYear}:${clientId}`;
      writePageCache(nextKey, {
        clients: data.clients,
        completed: data.completed,
        year: selectedYear,
      });
      setClients(data.clients);
      setCompleted(new Set(data.completed));
    }
    setLoading(false);
  }

  useEffect(() => {
    setClients(null);
    setCompleted(null);
    if (cached && isPageCacheFresh(cacheKey)) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void load(year);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  async function toggleMark(clientId: string, month: number, checked: boolean) {
    const ok = await confirm({
      action: "update",
      title: checked ? "Mark month complete?" : "Unmark month?",
      description: checked
        ? "Mark this bookkeeping month as completed?"
        : "Remove the completion mark for this month?",
    });
    if (!ok) return;

    const key = `${clientId}-${month}`;
    const next = new Set(displayCompleted);
    if (checked) next.add(key);
    else next.delete(key);
    setCompleted(next);
    writePageCache(cacheKey, {
      clients: displayClients,
      completed: [...next],
      year,
    });

    const res = await fetch("/api/bookkeeping/calendar", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, year, month, completed: checked }),
    });
    if (!res.ok) {
      void load(year);
    }
  }

  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const filteredClients = useMemo(
    () =>
      sortRowsByOrder(displayClients, tableOrder, (client) => {
        let latest: number | null = null;
        for (let month = 1; month <= 12; month += 1) {
          if (displayCompleted.has(`${client.id}-${month}`)) latest = month;
        }
        return latest;
      }),
    [displayClients, displayCompleted, tableOrder],
  );

  const showLoading = loading && displayClients.length === 0;
  const pdfColumns = [
    { header: "Client", cell: (client: ClientRow) => client.name },
    ...MONTHS.map((label, index) => ({
      header: label,
      cell: (client: ClientRow) =>
        displayCompleted.has(`${client.id}-${index + 1}`) ? "Done" : "",
    })),
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-medium">Bookkeeping Calendar</h2>
        <p className="text-muted-foreground">
          Monthly completion for {clientName}
        </p>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`Bookkeeping Calendar ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filteredClients}
            pdfFilename={`bookkeeping-calendar-${year}.pdf`}
            pdfLandscape
            extra={
              <>
                <WorkflowYearSelect
                  value={year}
                  onChange={setYear}
                  className="w-[140px]"
                />
                <TableOrderSelect value={tableOrder} onChange={setTableOrder} />
              </>
            }
          />

          <Table className="bk-cal">
            <colgroup>
              <col className="bk-cal-client" />
              {MONTHS.map((month) => (
                <col key={month} className="bk-cal-month" />
              ))}
            </colgroup>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead>Client</TableHead>
                {MONTHS.map((month) => (
                  <TableHead key={month} className="bk-cal-month-head">
                    {month}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {showLoading ? (
                <TableLoadingRows colSpan={13} rows={8} />
              ) : (
                filteredClients.map((client) => {
                  const doneCount = MONTHS.reduce(
                    (count, _, monthIndex) =>
                      displayCompleted.has(`${client.id}-${monthIndex + 1}`) ? count + 1 : count,
                    0,
                  );
                  return (
                    <TableRow key={client.id}>
                      <TableCell className={`whitespace-nowrap ${tableNameClassName}`}>
                        <span className="block">{client.name}</span>
                        <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                          {doneCount} of 12 complete
                        </span>
                      </TableCell>
                      {MONTHS.map((label, monthIndex) => {
                        const month = monthIndex + 1;
                        const key = `${client.id}-${month}`;
                        const checked = displayCompleted.has(key);
                        return (
                          <TableCell key={key} className="bk-cal-month-cell">
                            <button
                              type="button"
                              className={checked ? "bk-month bk-month-done" : "bk-month"}
                              aria-pressed={checked}
                              aria-label={`${client.name} ${label}${checked ? ", complete" : ", not complete"}`}
                              onClick={() => void toggleMark(client.id, month, !checked)}
                            >
                              {checked ? <Check strokeWidth={3} /> : null}
                            </button>
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })
              )}
              {!showLoading && filteredClients.length === 0 && (
                <TableRow>
                  <TableCell colSpan={13} className="text-center text-muted-foreground">
                    No calendar data found.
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
