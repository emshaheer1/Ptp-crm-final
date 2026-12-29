"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CrmClientSelect,
  crmClientBusinessName,
  toCrmClientOption,
} from "@/components/ui/crm-client-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { VirtualizedTableBody } from "@/components/ui/virtualized-table-body";
import { StatusCell } from "@/components/ui/status-cell";
import { isStatusField } from "@/lib/table-status";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import {
  ANNUAL_REPORT_DATE_FIELDS,
  ANNUAL_REPORT_STATE_OPTIONS,
  ANNUAL_REPORT_STATUS_OPTIONS,
  ANNUAL_REPORT_TABLE_COLUMNS,
  ANNUAL_REPORT_TRACKER_COLUMNS,
  ANNUAL_REPORT_TRACKER_EMPTY_FORM,
  dueDateFromLastFiled,
  formatAnnualReportField,
  formatMonthDayYear,
  toProfessionalCase,
  type AnnualReportTrackerFieldKey,
} from "@/lib/annual-report-tracker";
import { fromDateInputValue, toDateInputValue } from "@/lib/date-input";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { invalidateDeadlinePageCache, readPageCache } from "@/lib/page-cache";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import {
  DEFAULT_WORKFLOW_YEAR,
  annualReportTrackerCacheKey,
} from "@/lib/workflow-years";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { cn } from "@/lib/utils";

type AnnualReportTrackerRecord = {
  id: string;
  sortOrder: number;
  clientId: string | null;
} & Record<AnnualReportTrackerFieldKey, string>;

type Client = { id: string; name: string; companyName?: string | null };

const NOTE_FIELDS = new Set<AnnualReportTrackerFieldKey>(["registerAgent", "notes"]);

function cellClassName(col: (typeof ANNUAL_REPORT_TABLE_COLUMNS)[number]) {
  return cn(
    col.key === "companyName" && tableNameClassName,
    col.wrap ? "min-w-[var(--col-min)] max-w-[320px] whitespace-normal" : "whitespace-nowrap",
    col.sticky && "sticky left-0 z-10 bg-white",
  );
}

function displayCell(
  key: AnnualReportTrackerFieldKey,
  value: string | null | undefined,
) {
  if (value === null || value === undefined || value === "") return "—";
  return formatAnnualReportField(key, value);
}

function computedDueDate(lastFiled: string, fallback = "") {
  const dueDate = dueDateFromLastFiled(lastFiled);
  const raw = dueDate ? dueDate : fallback;
  return formatMonthDayYear(raw) ?? raw;
}

function renderCell(
  col: (typeof ANNUAL_REPORT_TABLE_COLUMNS)[number],
  value: string | null | undefined,
) {
  if (isStatusField(col.key, col.label)) {
    return <StatusCell value={value} />;
  }
  const text = displayCell(col.key, value);
  if (text === "—") return text;
  if (col.key === "lastFiled") {
    return <span className="annual-last-filed">{text}</span>;
  }
  if (col.key === "dueDate") {
    return <span className="annual-filing-target">{text}</span>;
  }
  return text;
}

function recordToForm(record: AnnualReportTrackerRecord): Record<AnnualReportTrackerFieldKey, string> & {
  clientId: string;
} {
  const form = { ...ANNUAL_REPORT_TRACKER_EMPTY_FORM, clientId: record.clientId ?? "" };
  for (const col of ANNUAL_REPORT_TRACKER_COLUMNS) {
    const raw = formatAnnualReportField(col.key, record[col.key] ?? "");
    form[col.key] = ANNUAL_REPORT_DATE_FIELDS.has(col.key) ? toDateInputValue(raw) : raw;
  }
  form.dueDate = toDateInputValue(computedDueDate(record.lastFiled, record.dueDate));
  return form;
}

export default function AnnualReportTrackerPage() {
  const confirm = useConfirm();
  const [year, setYear] = useState(DEFAULT_WORKFLOW_YEAR);
  const {
    data: records = [],
    loading,
    refresh,
  } = useCachedFetch<AnnualReportTrackerRecord[]>({
    cacheKey: annualReportTrackerCacheKey(year),
    url: `/api/workflow/annual-report-tracker?year=${year}`,
  });
  const cachedClients = readPageCache<Client[]>(clientsPageCacheKey());
  const [clients, setClients] = useState<Client[]>(
    cachedClients?.map(toCrmClientOption) ?? [],
  );
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AnnualReportTrackerRecord | null>(null);
  const [form, setForm] = useState({ ...ANNUAL_REPORT_TRACKER_EMPTY_FORM, clientId: "" });
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const custom = useCustomTableFields({ module: "annual-report-tracker" });
  const customForm = useCustomFieldForm(custom);

  useEffect(() => {
    setForm({ ...ANNUAL_REPORT_TRACKER_EMPTY_FORM, clientId: "" });
    setShowForm(false);
    setEditing(null);
    setSearch("");
    setStateFilter("all");
  }, [year]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!cachedClients) {
      fetch("/api/clients").then(async (r) => {
        if (r.ok) setClients((await r.json()).map(toCrmClientOption));
      });
    }
  }, [cachedClients]);

  const stateOptions = useMemo(() => {
    const states = new Set<string>(ANNUAL_REPORT_STATE_OPTIONS);
    for (const record of records) {
      const state = record.state.trim().toUpperCase();
      if (state) states.add(state);
    }
    return [...states].sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    const rows = records.filter((record) => {
      const state = record.state.trim().toUpperCase();
      if (stateFilter === "none" && state) return false;
      if (stateFilter !== "all" && stateFilter !== "none" && state !== stateFilter) return false;
      return matchesTableSearch(search, [
        ...ANNUAL_REPORT_TRACKER_COLUMNS.map((col) =>
          col.key === "dueDate"
            ? computedDueDate(record.lastFiled, record.dueDate)
            : record[col.key],
        ),
        ...custom.searchValues(record.id),
      ]);
    });
    return sortRowsByOrder(rows, tableOrder, (record) =>
      rowTime(computedDueDate(record.lastFiled, record.dueDate)),
    );
  }, [records, search, custom, tableOrder, stateFilter]);

  const pdfColumns = [
    ...ANNUAL_REPORT_TABLE_COLUMNS.map((col) => ({
      header: col.label,
      cell: (record: AnnualReportTrackerRecord) =>
        displayCell(
          col.key,
          col.key === "dueDate"
            ? computedDueDate(record.lastFiled, record.dueDate)
            : record[col.key],
        ),
    })),
    ...customFieldPdfColumns(custom),
  ];

  function openAdd() {
    setEditing(null);
    setForm({
      ...ANNUAL_REPORT_TRACKER_EMPTY_FORM,
      clientId: "",
      state: stateFilter !== "all" && stateFilter !== "none" ? stateFilter : "",
    });
    setShowForm(true);
    customForm.clear();
  }

  function resetForm() {
    setForm({ ...ANNUAL_REPORT_TRACKER_EMPTY_FORM, clientId: "" });
    setShowForm(false);
    setEditing(null);
    customForm.clear();
  }

  function openEdit(record: AnnualReportTrackerRecord) {
    setEditing(record);
    setForm(recordToForm(record));
    setShowForm(true);
    customForm.load(record.id);
  }

  function handleClientChange(clientId: string) {
    const client = clients.find((c) => c.id === clientId);
    const businessName = crmClientBusinessName(client) || client?.name || "";
    setForm((prev) => ({
      ...prev,
      clientId,
      companyName: client ? toProfessionalCase(businessName) : prev.companyName,
    }));
  }

  function updateField(key: AnnualReportTrackerFieldKey, value: string) {
    setForm((prev) => {
      if (key === "lastFiled") {
        const dueDate = dueDateFromLastFiled(value);
        return {
          ...prev,
          lastFiled: value,
          dueDate: dueDate ? toDateInputValue(dueDate) : "",
        };
      }
      if (key === "dueDate" && prev.lastFiled.trim()) return prev;
      return { ...prev, [key]: value };
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.companyName.trim()) return;

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const { clientId, ...fields } = form;
    const formattedFields = Object.fromEntries(
      Object.entries(fields).map(([key, value]) => {
        const fieldKey = key as AnnualReportTrackerFieldKey;
        const stored = ANNUAL_REPORT_DATE_FIELDS.has(fieldKey)
          ? fromDateInputValue(value)
          : value;
        return [key, formatAnnualReportField(fieldKey, stored)];
      }),
    ) as typeof fields;
    const payload = {
      year,
      clientId: clientId || undefined,
      ...formattedFields,
      dueDate: computedDueDate(formattedFields.lastFiled, formattedFields.dueDate),
    };

    const res = await fetch("/api/workflow/annual-report-tracker", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
    });

    if (res.ok) {
      if (editing) await customForm.save(editing.id);
      else {
        const saved = await res.json().catch(() => null);
        if (saved?.id) await custom.applyPendingValues(saved.id);
      }
      resetForm();
      invalidateDeadlinePageCache();
      await refresh();
    }
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch("/api/workflow/annual-report-tracker", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      invalidateDeadlinePageCache();
      await refresh();
    }
  }

  const formFields = (
    <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="clientSelect">Company (from CRM)</Label>
        <CrmClientSelect
          id="clientSelect"
          clients={clients}
          value={form.clientId}
          onValueChange={handleClientChange}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="companyName">Business Name</Label>
        <Input
          id="companyName"
          required
          value={form.companyName}
          onChange={(e) =>
            setForm((prev) => ({
              ...prev,
              companyName: e.target.value,
              clientId: "",
            }))
          }
        />
      </div>
      {ANNUAL_REPORT_TRACKER_COLUMNS.filter((col) => col.key !== "companyName").map((col) => (
        <div
          key={col.key}
          className={NOTE_FIELDS.has(col.key) ? "space-y-2 sm:col-span-2" : "space-y-2"}
        >
          <Label htmlFor={col.key}>{col.label}</Label>
          {col.key === "status" ? (
            <Select value={form.status || undefined} onValueChange={(value) => updateField("status", value)}>
              <SelectTrigger id="status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {ANNUAL_REPORT_STATUS_OPTIONS.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : col.key === "state" ? (
            <Select value={form.state || undefined} onValueChange={(value) => updateField("state", value)}>
              <SelectTrigger id="state">
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
              <SelectContent>
                {stateOptions.map((state) => (
                  <SelectItem key={state} value={state}>
                    {state}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : NOTE_FIELDS.has(col.key) ? (
            <Textarea
              id={col.key}
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
              rows={2}
            />
          ) : ANNUAL_REPORT_DATE_FIELDS.has(col.key) ? (
            <Input
              id={col.key}
              type="date"
              value={form[col.key]}
              readOnly={col.key === "dueDate" && Boolean(form.lastFiled.trim())}
              onChange={(e) => updateField(col.key, e.target.value)}
            />
          ) : (
            <Input
              id={col.key}
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
            />
          )}
          {col.key === "dueDate" && (
            <p className="text-xs text-muted-foreground">
              Fills automatically as one year after Last Filed.
            </p>
          )}
        </div>
      ))}
    </div>
  );

  const columnCount = ANNUAL_REPORT_TABLE_COLUMNS.length + 1 + custom.fields.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Annual Report Tracker</h1>
          <p className="page-subtitle">{year} company annual report filings</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <WorkflowYearSelect value={year} onChange={setYear} />
          <Button
            onClick={openAdd}
          >
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        </div>
      </div>

      <Dialog open={showForm && !editing} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add Annual Report Tracker Record</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formFields}
            <AddCustomFieldButton custom={custom} />
            <div className="flex gap-2">
              <Button type="submit">Save Record</Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit Annual Report Tracker Record</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formFields}
            <CustomFieldEditFields
              custom={custom}
              values={customForm.values}
              onChange={customForm.setField}
            />
            <div className="flex gap-2">
              <Button type="submit">Update Record</Button>
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <div>
      <TableToolbar
        title={`Annual Report Tracker ${year}`}
        pdfColumns={pdfColumns}
        pdfRows={filteredRecords}
        pdfLandscape
        searchValue={search}
        onSearchChange={setSearch}
        extra={
          <>
            <Select value={stateFilter} onValueChange={setStateFilter}>
              <SelectTrigger className="h-8 w-[168px] shrink-0 whitespace-nowrap bg-white" aria-label="State">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All states</SelectItem>
                {stateOptions.map((state) => (
                  <SelectItem key={state} value={state}>
                    {state}
                  </SelectItem>
                ))}
                <SelectItem value="none">No state</SelectItem>
              </SelectContent>
            </Select>
            <TableOrderSelect value={tableOrder} onChange={setTableOrder} />
          </>
        }
      />
      <Card className="overflow-hidden rounded-none border-x border-b border-t-0 shadow-none">
        <CardContent className="overflow-x-auto p-0">
          <Table className="w-max min-w-full">
            <TableHeader>
              <TableRow className="table-header-brand">
                {ANNUAL_REPORT_TABLE_COLUMNS.map((col) => (
                  <TableHead
                    key={col.key}
                    className={cn(
                      "whitespace-nowrap table-header-brand-cell",
                      col.sticky && "sticky left-0 z-20",
                    )}
                    style={{ minWidth: col.minWidth }}
                  >
                    {col.label}
                  </TableHead>
                ))}
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="sticky right-0 z-20 min-w-[100px] table-header-brand-cell">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            {loading && records.length === 0 ? (
              <TableBody>
                <InlineTableLoader colSpan={columnCount} message="Loading annual report tracker records..." />
              </TableBody>
            ) : (
              <VirtualizedTableBody
                items={filteredRecords}
                colSpan={columnCount}
                empty={
                  <TableRow>
                    <TableCell colSpan={columnCount} className="text-center text-muted-foreground">
                        {records.length === 0
                        ? `No annual report tracker records for ${year} yet. Click Add Record to create one.`
                        : "No records match this state or search."}
                    </TableCell>
                  </TableRow>
                }
                renderRow={(record) => {
                  const dueDate = computedDueDate(record.lastFiled, record.dueDate);
                  return (
                    <TableRow key={record.id}>
                      {ANNUAL_REPORT_TABLE_COLUMNS.map((col) => (
                        <TableCell
                          key={col.key}
                          className={cellClassName(col)}
                          style={{ minWidth: col.minWidth, ["--col-min" as string]: `${col.minWidth}px` }}
                        >
                          {col.key === "dueDate"
                            ? renderCell(col, dueDate)
                            : renderCell(col, record[col.key])}
                        </TableCell>
                      ))}
                      <CustomFieldCells custom={custom} recordId={record.id} />
                      <TableCell className="sticky right-0 z-10 bg-white">
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(record)}
                            aria-label={`Edit ${record.companyName}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-red-600"
                            onClick={() => handleDelete(record.id)}
                            aria-label={`Delete ${record.companyName}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }}
              />
            )}
          </Table>
        </CardContent>
      </Card>
      </div>
    </div>
  );
}
