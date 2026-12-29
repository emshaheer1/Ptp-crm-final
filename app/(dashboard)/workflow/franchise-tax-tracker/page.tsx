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
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import {
  FRANCHISE_TAX_TRACKER_COLUMNS,
  FRANCHISE_TAX_TRACKER_EMPTY_FORM,
  franchiseTaxDeadline,
  type FranchiseTaxTrackerFieldKey,
} from "@/lib/franchise-tax-tracker";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { readPageCache } from "@/lib/page-cache";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import {
  DEFAULT_WORKFLOW_YEAR,
  franchiseTaxTrackerCacheKey,
} from "@/lib/workflow-years";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { cn } from "@/lib/utils";

type FranchiseTaxTrackerRecord = {
  id: string;
  sortOrder: number;
  clientId: string | null;
} & Record<FranchiseTaxTrackerFieldKey, string>;

type Client = { id: string; name: string; companyName?: string | null };

const NOTE_FIELDS = new Set<FranchiseTaxTrackerFieldKey>(["comments", "additionalNotes"]);

function cellClassName(col: (typeof FRANCHISE_TAX_TRACKER_COLUMNS)[number]) {
  return cn(
    col.key === "companyName" && tableNameClassName,
    col.wrap ? "min-w-[var(--col-min)] max-w-[320px] whitespace-normal" : "whitespace-nowrap",
    col.sticky && "sticky left-0 z-10 bg-white",
  );
}

function displayCell(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function renderCell(
  col: (typeof FRANCHISE_TAX_TRACKER_COLUMNS)[number],
  value: string | null | undefined,
) {
  if (isStatusField(col.key, col.label)) {
    return <StatusCell value={value} />;
  }
  return displayCell(value);
}

function recordToForm(record: FranchiseTaxTrackerRecord): Record<FranchiseTaxTrackerFieldKey, string> & {
  clientId: string;
} {
  const form = { ...FRANCHISE_TAX_TRACKER_EMPTY_FORM, clientId: record.clientId ?? "" };
  for (const col of FRANCHISE_TAX_TRACKER_COLUMNS) {
    form[col.key] = record[col.key] ?? "";
  }
  return form;
}

export default function FranchiseTaxTrackerPage() {
  const confirm = useConfirm();
  const [year, setYear] = useState(DEFAULT_WORKFLOW_YEAR);
  const {
    data: records = [],
    loading,
    refresh,
  } = useCachedFetch<FranchiseTaxTrackerRecord[]>({
    cacheKey: franchiseTaxTrackerCacheKey(year),
    url: `/api/workflow/franchise-tax-tracker?year=${year}`,
  });
  const cachedClients = readPageCache<Client[]>(clientsPageCacheKey());
  const [clients, setClients] = useState<Client[]>(
    cachedClients?.map(toCrmClientOption) ?? [],
  );
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<FranchiseTaxTrackerRecord | null>(null);
  const [form, setForm] = useState({ ...FRANCHISE_TAX_TRACKER_EMPTY_FORM, clientId: "" });
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const custom = useCustomTableFields({ module: "franchise-tax-tracker" });
  const customForm = useCustomFieldForm(custom);

  useEffect(() => {
    setForm({ ...FRANCHISE_TAX_TRACKER_EMPTY_FORM, clientId: "" });
    setShowForm(false);
    setEditing(null);
    setSearch("");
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

  const filteredRecords = useMemo(() => {
    const rows = records.filter((record) =>
      matchesTableSearch(search, [
        ...FRANCHISE_TAX_TRACKER_COLUMNS.map((col) => record[col.key]),
        ...custom.searchValues(record.id),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (record) => record.sortOrder);
  }, [records, search, custom, tableOrder]);

  const pdfColumns = [
    ...FRANCHISE_TAX_TRACKER_COLUMNS.map((col) => ({
      header: col.label,
      cell: (record: FranchiseTaxTrackerRecord) => displayCell(record[col.key]),
    })),
    ...customFieldPdfColumns(custom),
  ];

  function resetForm() {
    setForm({ ...FRANCHISE_TAX_TRACKER_EMPTY_FORM, clientId: "" });
    setShowForm(false);
    setEditing(null);
    customForm.clear();
  }

  function openEdit(record: FranchiseTaxTrackerRecord) {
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
      companyName: client ? businessName : prev.companyName,
    }));
  }

  function updateField(key: FranchiseTaxTrackerFieldKey, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.companyName.trim()) return;

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const { clientId, ...fields } = form;
    const payload = {
      year,
      clientId: clientId || undefined,
      ...fields,
    };

    const res = await fetch("/api/workflow/franchise-tax-tracker", {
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
      await refresh();
    }
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch("/api/workflow/franchise-tax-tracker", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await refresh();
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
        <Label htmlFor="companyName">Company Name</Label>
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
      {FRANCHISE_TAX_TRACKER_COLUMNS.filter((col) => col.key !== "companyName").map((col) => (
        <div
          key={col.key}
          className={NOTE_FIELDS.has(col.key) ? "space-y-2 sm:col-span-2" : "space-y-2"}
        >
          <Label htmlFor={col.key}>{col.label}</Label>
          {NOTE_FIELDS.has(col.key) ? (
            <Textarea
              id={col.key}
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
              rows={2}
            />
          ) : (
            <Input
              id={col.key}
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
            />
          )}
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Franchise Tax Tracker</h1>
          <p className="page-subtitle">
            Deadline {franchiseTaxDeadline(year)} — {year} franchise tax filings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <WorkflowYearSelect value={year} onChange={setYear} />
          <Button
            onClick={() => {
              setEditing(null);
              setForm({ ...FRANCHISE_TAX_TRACKER_EMPTY_FORM, clientId: "" });
              setShowForm(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        </div>
      </div>

      <Dialog open={showForm && !editing} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add Franchise Tax Tracker Record</DialogTitle>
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
            <DialogTitle>Edit Franchise Tax Tracker Record</DialogTitle>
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

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`Franchise Tax Tracker ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <p className="mb-3 text-xs text-muted-foreground">
            {records.length} records for {year} — scroll horizontally to view all{" "}
            {FRANCHISE_TAX_TRACKER_COLUMNS.length} columns
          </p>
          <Table className="w-max min-w-full">
            <TableHeader>
              <TableRow className="table-header-brand">
                {FRANCHISE_TAX_TRACKER_COLUMNS.map((col) => (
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
                <InlineTableLoader colSpan={12 + custom.fields.length} message="Loading franchise tax tracker records..." />
              </TableBody>
            ) : (
              <VirtualizedTableBody
                items={filteredRecords}
                colSpan={12 + custom.fields.length}
                empty={
                  <TableRow>
                    <TableCell colSpan={12 + custom.fields.length} className="text-center text-muted-foreground">
                      {records.length === 0
                        ? `No franchise tax tracker records for ${year} yet. Click Add Record to create one.`
                        : "No records match your search."}
                    </TableCell>
                  </TableRow>
                }
                renderRow={(record) => (
                  <TableRow key={record.id}>
                    {FRANCHISE_TAX_TRACKER_COLUMNS.map((col) => (
                      <TableCell
                        key={col.key}
                        className={cellClassName(col)}
                        style={{ minWidth: col.minWidth, ["--col-min" as string]: `${col.minWidth}px` }}
                      >
                        {renderCell(col, record[col.key])}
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
                )}
              />
            )}
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
