"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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
} from "@/components/ui/table";
import { useConfirm } from "@/components/ui/confirm-provider";
import { InlineTableLoader } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { VirtualizedTableBody } from "@/components/ui/virtualized-table-body";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import { US_STATES } from "@/lib/us-address";
import {
  formatStateRegistrationState,
  isHttpUrl,
  recordToForm,
  STATE_BUSINESS_REGISTRATION_CACHE_KEY,
  STATE_BUSINESS_REGISTRATION_COLUMNS,
  STATE_BUSINESS_REGISTRATION_EMPTY_FORM,
  STATE_REGISTRATION_FILING_METHODS,
  STATE_REGISTRATION_LONG_FIELDS,
  type StateBusinessRegistrationFieldKey,
  type StateBusinessRegistrationRecord,
} from "@/lib/state-business-registration";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { cn } from "@/lib/utils";

function displayCell(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function renderFormLink(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "—";
  if (!isHttpUrl(trimmed)) return trimmed;
  return (
    <a
      href={trimmed}
      target="_blank"
      rel="noreferrer"
      className="break-all font-medium text-sky-700 underline underline-offset-2"
    >
      {trimmed}
    </a>
  );
}

function cellClassName(col: (typeof STATE_BUSINESS_REGISTRATION_COLUMNS)[number]) {
  return cn(
    col.key === "state" && "font-medium",
    col.wrap ? "min-w-[var(--col-min)] max-w-[320px] whitespace-normal" : "whitespace-nowrap",
    col.sticky && "sticky left-0 z-10 bg-white",
  );
}

export function StateBusinessRegistrationTable() {
  const confirm = useConfirm();
  const {
    data: records = [],
    loading,
    refresh,
  } = useCachedFetch<StateBusinessRegistrationRecord[]>({
    cacheKey: STATE_BUSINESS_REGISTRATION_CACHE_KEY,
    url: "/api/business-essentials/state-business-registration",
  });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<StateBusinessRegistrationRecord | null>(null);
  const [form, setForm] = useState(STATE_BUSINESS_REGISTRATION_EMPTY_FORM);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const custom = useCustomTableFields({ module: "state-business-registration" });
  const customForm = useCustomFieldForm(custom);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filteredRecords = useMemo(() => {
    const rows = records.filter((record) =>
      matchesTableSearch(search, [
        formatStateRegistrationState(record.state),
        ...STATE_BUSINESS_REGISTRATION_COLUMNS.map((col) => record[col.key]),
        ...custom.searchValues(record.id),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (record) => record.sortOrder);
  }, [records, search, custom, tableOrder]);

  const pdfColumns = [
    ...STATE_BUSINESS_REGISTRATION_COLUMNS.map((col) => ({
      header: col.label,
      cell: (record: StateBusinessRegistrationRecord) =>
        col.key === "state"
          ? formatStateRegistrationState(record.state)
          : record[col.key],
    })),
    ...customFieldPdfColumns(custom),
  ];

  function resetForm() {
    setForm(STATE_BUSINESS_REGISTRATION_EMPTY_FORM);
    setShowForm(false);
    setEditing(null);
    setError("");
    customForm.clear();
  }

  function openCreate() {
    resetForm();
    setShowForm(true);
  }

  function openEdit(record: StateBusinessRegistrationRecord) {
    setError("");
    setEditing(record);
    setForm(recordToForm(record));
    setShowForm(true);
    customForm.load(record.id);
  }

  function updateField(key: StateBusinessRegistrationFieldKey, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!form.state.trim()) {
      setError("State is required.");
      return;
    }

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = Object.fromEntries(
      Object.entries(form).map(([key, value]) => [key, value.trim()]),
    );

    const res = await fetch("/api/business-essentials/state-business-registration", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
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
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(
      typeof data.error === "string"
        ? data.error
        : "Failed to save state registration record.",
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch("/api/business-essentials/state-business-registration", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await refresh();
  }

  const formFields = (
    <div className="grid max-h-[60vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="sbr-state">State</Label>
        <Select value={form.state} onValueChange={(value) => updateField("state", value)}>
          <SelectTrigger id="sbr-state">
            <SelectValue placeholder="Select state" />
          </SelectTrigger>
          <SelectContent>
            {US_STATES.map((state) => (
              <SelectItem key={state.value} value={state.value}>
                {state.value} — {state.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="sbr-filingMethod">Filing Method</Label>
        <Select
          value={form.filingMethod || "__none__"}
          onValueChange={(value) =>
            updateField("filingMethod", value === "__none__" ? "" : value)
          }
        >
          <SelectTrigger id="sbr-filingMethod">
            <SelectValue placeholder="Select method" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__none__">Not set</SelectItem>
            {STATE_REGISTRATION_FILING_METHODS.map((method) => (
              <SelectItem key={method} value={method}>
                {method}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {STATE_BUSINESS_REGISTRATION_COLUMNS.filter(
        (col) => col.key !== "state" && col.key !== "filingMethod",
      ).map((col) => (
        <div
          key={col.key}
          className={STATE_REGISTRATION_LONG_FIELDS.has(col.key) ? "space-y-2 sm:col-span-2" : "space-y-2"}
        >
          <Label htmlFor={`sbr-${col.key}`}>{col.label}</Label>
          {STATE_REGISTRATION_LONG_FIELDS.has(col.key) ? (
            <Textarea
              id={`sbr-${col.key}`}
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
              rows={col.key === "formLink" ? 2 : 3}
              placeholder={
                col.key === "formPurpose"
                  ? "e.g. Annual Report, Foreign Qualification, Sales Tax Registration"
                  : col.key === "formLink"
                    ? "Paste the official form or filing URL"
                    : undefined
              }
            />
          ) : (
            <Input
              id={`sbr-${col.key}`}
              value={form[col.key]}
              onChange={(e) => updateField(col.key, e.target.value)}
            />
          )}
        </div>
      ))}
    </div>
  );

  const columnCount = STATE_BUSINESS_REGISTRATION_COLUMNS.length + 1 + custom.fields.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">State Business Registration</h1>
          <p className="page-subtitle">
            Master reference for state registration, tax, annual report, and licensing filings
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        </div>
      </div>

      <Dialog open={showForm && !editing} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add State Registration</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formFields}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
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
            <DialogTitle>Edit State Registration</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formFields}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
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
            title="State Business Registration"
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            className="max-w-none"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <p className="mb-3 text-xs text-muted-foreground">
            {records.length} records — one row per form or filing. Scroll horizontally to view all{" "}
            {STATE_BUSINESS_REGISTRATION_COLUMNS.length} columns.
          </p>
          <Table className="w-max min-w-full">
            <TableHeader>
              <TableRow className="table-header-brand">
                {STATE_BUSINESS_REGISTRATION_COLUMNS.map((col) => (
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
                <InlineTableLoader
                  colSpan={columnCount}
                  message="Loading state registration records..."
                />
              </TableBody>
            ) : (
              <VirtualizedTableBody
                items={filteredRecords}
                colSpan={columnCount}
                empty={
                  <TableRow>
                    <TableCell colSpan={columnCount} className="text-center text-muted-foreground">
                      {records.length === 0
                        ? 'No state registration records yet. Click "Add Record" to create one.'
                        : "No records match your search."}
                    </TableCell>
                  </TableRow>
                }
                renderRow={(record) => (
                  <TableRow key={record.id}>
                    {STATE_BUSINESS_REGISTRATION_COLUMNS.map((col) => (
                      <TableCell
                        key={col.key}
                        className={cellClassName(col)}
                        style={{ minWidth: col.minWidth, ["--col-min" as string]: `${col.minWidth}px` }}
                      >
                        {col.key === "state"
                          ? formatStateRegistrationState(record.state)
                          : col.key === "formLink"
                            ? renderFormLink(record.formLink)
                            : displayCell(record[col.key])}
                      </TableCell>
                    ))}
                    <CustomFieldCells custom={custom} recordId={record.id} />
                    <TableCell className="sticky right-0 z-10 bg-white">
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEdit(record)}
                          aria-label={`Edit ${formatStateRegistrationState(record.state)}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => handleDelete(record.id)}
                          aria-label={`Delete ${formatStateRegistrationState(record.state)}`}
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
