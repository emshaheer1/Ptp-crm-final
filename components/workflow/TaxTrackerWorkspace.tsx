"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { MoneyCell } from "@/components/ui/money-cell";
import { isMoneyField, moneyToneForField } from "@/lib/money-display";
import { matchesTableSearch } from "@/lib/table-search";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import { isDateFormField } from "@/lib/date-input";
import {
  TAX_TRACKER_COLUMNS,
  TAX_TRACKER_DATE_FIELDS,
  TAX_TRACKER_EFILE_STATUSES,
  TAX_TRACKER_EMPTY_FORM,
  TAX_TRACKER_FORMS,
  TAX_TRACKER_YES_NO,
  TAX_TRACKER_YES_NO_FIELDS,
  normalizeTaxTrackerEfileStatus,
  normalizeTaxTrackerYesNo,
  taxTrackerFromDateInputValue,
  taxTrackerToDateInputValue,
  type TaxTrackerFieldKey,
} from "@/lib/tax-tracker";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { invalidatePageCache, readPageCache } from "@/lib/page-cache";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import {
  DEFAULT_NEW_TAX_TRACKER_YEAR,
  DEFAULT_TAX_TRACKER_YEAR,
  NEW_TAX_TRACKER_YEARS,
  TAX_TRACKER_YEARS,
  taxTrackerCacheKey,
  taxTrackerClientCacheKey,
} from "@/lib/workflow-years";
import type { DizaBrand } from "@/lib/diza-brand";
import { dizaSharedCacheKey } from "@/lib/diza-shared";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { CrmClientSelect, toCrmClientOption } from "@/components/ui/crm-client-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { firstRowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { LockedClientNameField } from "@/components/clients/LockedClientNameField";
import { cn } from "@/lib/utils";
import { TaxTrackerKind } from "@prisma/client";

type TaxTrackerRecord = {
  id: string;
  sortOrder: number;
  clientId: string | null;
} & Record<TaxTrackerFieldKey, string>;

type Client = { id: string; name: string; companyName?: string | null };

const NOTE_FIELDS = new Set<TaxTrackerFieldKey>([
  "notesByPreparer",
  "notesByReviewer",
  "locationLink",
  "extension",
]);

const DATE_FIELDS = new Set<TaxTrackerFieldKey>(TAX_TRACKER_DATE_FIELDS);
const YES_NO_FIELDS = new Set<TaxTrackerFieldKey>(TAX_TRACKER_YES_NO_FIELDS);

function isTaxTrackerDateColumn(col: (typeof TAX_TRACKER_COLUMNS)[number]) {
  return DATE_FIELDS.has(col.key) || isDateFormField(col.key, col.label);
}

function cellClassName(col: (typeof TAX_TRACKER_COLUMNS)[number]) {
  return cn(
    col.key === "clientName" && tableNameClassName,
    col.wrap ? "min-w-[var(--col-min)] max-w-[320px] whitespace-normal" : "whitespace-nowrap",
    col.sticky && "sticky left-0 z-10 bg-white",
  );
}

function displayCell(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function renderCell(col: (typeof TAX_TRACKER_COLUMNS)[number], value: string | null | undefined) {
  if (isStatusField(col.key, col.label)) {
    return <StatusCell value={value} />;
  }
  if (isMoneyField(col.key, col.label)) {
    return <MoneyCell value={value} tone={moneyToneForField(col.key)} />;
  }
  return displayCell(value);
}

function recordToForm(record: TaxTrackerRecord): Record<TaxTrackerFieldKey, string> & {
  clientId: string;
} {
  const form = { ...TAX_TRACKER_EMPTY_FORM, clientId: record.clientId ?? "" };
  for (const col of TAX_TRACKER_COLUMNS) {
    const raw = record[col.key] ?? "";
    if (isTaxTrackerDateColumn(col)) {
      form[col.key] = taxTrackerToDateInputValue(raw);
    } else if (YES_NO_FIELDS.has(col.key)) {
      form[col.key] = normalizeTaxTrackerYesNo(raw);
    } else if (col.key === "efileStatus") {
      form[col.key] = normalizeTaxTrackerEfileStatus(raw);
    } else {
      form[col.key] = raw;
    }
  }
  return form;
}

function formToPayload(
  fields: Record<TaxTrackerFieldKey, string>,
): Record<TaxTrackerFieldKey, string> {
  const payload = { ...fields };
  for (const col of TAX_TRACKER_COLUMNS) {
    if (isTaxTrackerDateColumn(col)) {
      payload[col.key] = taxTrackerFromDateInputValue(payload[col.key]);
    }
  }
  return payload;
}

export function TaxTrackerWorkspace({
  kind,
  title,
  customModule,
  clientId,
  clientName,
  sharedAcrossDiza = false,
  dizaBrand,
}: {
  kind: TaxTrackerKind;
  title: string;
  customModule: string;
  clientId?: string;
  clientName?: string;
  sharedAcrossDiza?: boolean;
  dizaBrand?: DizaBrand;
}) {
  const confirm = useConfirm();
  const scoped = Boolean(clientId && clientName);
  const years = kind === TaxTrackerKind.NEW ? NEW_TAX_TRACKER_YEARS : TAX_TRACKER_YEARS;
  const defaultYear =
    kind === TaxTrackerKind.NEW ? DEFAULT_NEW_TAX_TRACKER_YEAR : DEFAULT_TAX_TRACKER_YEAR;
  const [year, setYear] = useState(defaultYear);
  const cacheKey = scoped && clientId
    ? sharedAcrossDiza
      ? dizaSharedCacheKey("tax-returns", dizaBrand ?? "taco-bell", year)
      : taxTrackerClientCacheKey(clientId, year)
    : taxTrackerCacheKey(year, kind);
  const apiUrl = scoped && clientId
    ? `/api/clients/${clientId}/tax-returns?year=${year}`
    : `/api/workflow/tax-tracker?year=${year}&kind=${kind}`;
  const {
    data: records = [],
    loading,
    refresh,
  } = useCachedFetch<TaxTrackerRecord[]>({
    cacheKey,
    url: apiUrl,
  });
  const cachedClients = readPageCache<Client[]>(clientsPageCacheKey());
  const [clients, setClients] = useState<Client[]>(
    cachedClients?.map(toCrmClientOption) ?? [],
  );
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<TaxTrackerRecord | null>(null);
  const [form, setForm] = useState({
    ...TAX_TRACKER_EMPTY_FORM,
    clientId: clientId ?? "",
    clientName: clientName ?? "",
  });
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const custom = useCustomTableFields({ module: customModule });
  const customForm = useCustomFieldForm(custom);

  useEffect(() => {
    setForm({
      ...TAX_TRACKER_EMPTY_FORM,
      clientId: clientId ?? "",
      clientName: clientName ?? "",
    });
    setShowForm(false);
    setEditing(null);
    setSearch("");
  }, [year, clientId, clientName]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (scoped || cachedClients) return;
    fetch("/api/clients").then(async (r) => {
      if (r.ok) setClients((await r.json()).map(toCrmClientOption));
    });
  }, [cachedClients, scoped]);

  const filteredRecords = useMemo(() => {
    const rows = records.filter((record) =>
      matchesTableSearch(search, [
        ...TAX_TRACKER_COLUMNS.map((col) => record[col.key]),
        ...custom.searchValues(record.id),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (record) =>
      firstRowTime(record.recordDate, record.efileDateUsama, record.dateOfReview, record.efilled),
    );
  }, [records, search, custom, tableOrder]);

  const pdfColumns = [
    ...TAX_TRACKER_COLUMNS.map((col) => ({
      header: col.label,
      cell: (record: TaxTrackerRecord) => displayCell(record[col.key]),
    })),
    ...customFieldPdfColumns(custom),
  ];

  function emptyForm() {
    return {
      ...TAX_TRACKER_EMPTY_FORM,
      clientId: clientId ?? "",
      clientName: clientName ?? "",
    };
  }

  function invalidateLinkedCaches(savedClientId?: string | null) {
    if (kind === TaxTrackerKind.NEW) {
      invalidatePageCache("workflow:tax-tracker:NEW:");
    }
    const linkedId = clientId ?? savedClientId;
    if (linkedId) invalidatePageCache(`clients:${linkedId}:tax-returns`);
  }

  function resetForm() {
    setForm(emptyForm());
    setShowForm(false);
    setEditing(null);
    customForm.clear();
  }

  function openEdit(record: TaxTrackerRecord) {
    setEditing(record);
    setForm(recordToForm(record));
    customForm.load(record.id);
  }

  function handleClientChange(clientId: string) {
    const client = clients.find((c) => c.id === clientId);
    setForm((prev) => ({
      ...prev,
      clientId,
      clientName: client?.name ?? prev.clientName,
    }));
  }

  function updateField(key: TaxTrackerFieldKey, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.clientName.trim() && !clientName) return;

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const { clientId: formClientId, ...fields } = form;
    const payload = {
      year,
      kind,
      clientId: scoped ? clientId : formClientId || undefined,
      ...formToPayload(fields),
      ...(scoped && clientName ? { clientName } : {}),
    };

    const res = await fetch(
      scoped && clientId ? `/api/clients/${clientId}/tax-returns` : "/api/workflow/tax-tracker",
      {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
      },
    );

    if (res.ok) {
      const saved = await res.json().catch(() => null);
      if (editing) await customForm.save(editing.id);
      else if (saved?.id) await custom.applyPendingValues(saved.id);
      invalidateLinkedCaches(
        typeof saved?.clientId === "string" ? saved.clientId : payload.clientId,
      );
      resetForm();
      await refresh();
    }
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const deletedClientId = records.find((record) => record.id === id)?.clientId;
    const res = await fetch(
      scoped && clientId ? `/api/clients/${clientId}/tax-returns` : "/api/workflow/tax-tracker",
      {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      },
    );
    if (res.ok) {
      invalidateLinkedCaches(clientId ?? deletedClientId);
      await refresh();
    }
  }

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      {scoped && clientName ? (
        <LockedClientNameField name={clientName} />
      ) : (
        <>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="clientSelect">Client / Business (from CRM)</Label>
            <CrmClientSelect
              id="clientSelect"
              clients={clients}
              value={form.clientId}
              onValueChange={handleClientChange}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="clientName">Client / Business Name</Label>
            <Input
              id="clientName"
              required
              value={form.clientName}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  clientName: e.target.value,
                  clientId: "",
                }))
              }
            />
          </div>
        </>
      )}
      {TAX_TRACKER_COLUMNS.filter((col) => col.key !== "clientName").map((col) => (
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
          ) : col.key === "taxForm" ? (
            <Select
              value={form.taxForm || undefined}
              onValueChange={(value) => updateField("taxForm", value)}
            >
              <SelectTrigger id={col.key}>
                <SelectValue placeholder="Select form" />
              </SelectTrigger>
              <SelectContent>
                {TAX_TRACKER_FORMS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : col.key === "efileStatus" ? (
            <Select
              value={form.efileStatus || undefined}
              onValueChange={(value) => updateField("efileStatus", value)}
            >
              <SelectTrigger id={col.key}>
                <SelectValue placeholder="Select efile status" />
              </SelectTrigger>
              <SelectContent>
                {TAX_TRACKER_EFILE_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : YES_NO_FIELDS.has(col.key) ? (
            <Select
              value={form[col.key] || undefined}
              onValueChange={(value) => updateField(col.key, value)}
            >
              <SelectTrigger id={col.key}>
                <SelectValue placeholder="Select yes or no" />
              </SelectTrigger>
              <SelectContent>
                {TAX_TRACKER_YES_NO.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : isTaxTrackerDateColumn(col) ? (
            <Input
              id={col.key}
              type="date"
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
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
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">
            {year} tax return tracking{scoped && clientName ? ` for ${clientName}` : " across all clients"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <WorkflowYearSelect
            value={year}
            onChange={setYear}
            years={years}
          />
          <Button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        </div>
      </div>

      {showForm && !editing && (
        <Card>
          <CardHeader>
            <CardTitle>New record</CardTitle>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit record</DialogTitle>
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
            title={`${title} ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <p className="mb-3 text-xs text-muted-foreground">
            {records.length} records for {year} — scroll horizontally to view all{" "}
            {TAX_TRACKER_COLUMNS.length} columns
          </p>
          <Table className="w-max min-w-full">
            <TableHeader>
              <TableRow className="table-header-brand">
                {TAX_TRACKER_COLUMNS.map((col) => (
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
                <InlineTableLoader colSpan={20 + custom.fields.length} message={`Loading ${title.toLowerCase()} records...`} />
              </TableBody>
            ) : (
              <VirtualizedTableBody
                items={filteredRecords}
                colSpan={20 + custom.fields.length}
                empty={
                  <TableRow>
                    <TableCell colSpan={20 + custom.fields.length} className="text-center text-muted-foreground">
                      {records.length === 0
                        ? `No ${title.toLowerCase()} records for ${year} yet. Click Add Record to create one.`
                        : "No records match your search."}
                    </TableCell>
                  </TableRow>
                }
                renderRow={(record) => (
                  <TableRow key={record.id}>
                    {TAX_TRACKER_COLUMNS.map((col) => (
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
                          aria-label={`Edit ${record.clientName}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => handleDelete(record.id)}
                          aria-label={`Delete ${record.clientName}`}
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
