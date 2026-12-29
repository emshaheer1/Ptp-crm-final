"use client";

import { FormEvent, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { useSession } from "next-auth/react";
import { FilingStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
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
} from "@/components/ui/table";
import { useConfirm } from "@/components/ui/confirm-provider";
import { InlineTableLoader } from "@/components/ui/loading";
import { MoneyCell } from "@/components/ui/money-cell";
import { StatusCell } from "@/components/ui/status-cell";
import { formatStatusLabel, isStatusField } from "@/lib/table-status";
import { formatMoneyValue } from "@/lib/money-display";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { canEditClientData } from "@/lib/permissions";
import { LockedClientNameField } from "@/components/clients/LockedClientNameField";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import { invalidateDeadlinePageCache } from "@/lib/page-cache";
import { formatDate } from "@/lib/utils";
import { isDateFormField, toDateInputValue } from "@/lib/date-input";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { firstRowTime, rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  defaultServiceYear,
  recordBelongsToServiceYear,
  type WorkflowYear,
} from "@/lib/service-year";

type FieldConfig = {
  key: string;
  label: string;
  type?: "text" | "number" | "date" | "textarea" | "status";
};

type ColumnFormat = "currency" | "date";

type ModuleManagerProps<T extends { id: string }> = {
  clientId: string;
  clientName: string;
  title: string;
  apiPath: string;
  fields: FieldConfig[];
  columns: { key: keyof T | string; label: string; formatType?: ColumnFormat }[];
  emptyForm: Record<string, string | number>;
  statusKey?: string;
  yearFilter?: "dueDate" | "taxYear";
  yearField?: string;
};

function isModuleDateField(field: FieldConfig) {
  return field.type === "date" || isDateFormField(field.key, field.label);
}

function formatCellValue(value: unknown, formatType?: ColumnFormat) {
  if (value == null || value === "") return "—";
  if (formatType === "currency") {
    return formatMoneyValue(Number(value));
  }
  if (formatType === "date") {
    return formatDate(value as string);
  }
  return String(value);
}

export function ModuleManager<T extends { id: string }>({
  clientId,
  clientName,
  title,
  apiPath,
  fields,
  columns,
  emptyForm,
  statusKey,
  yearFilter,
  yearField,
}: ModuleManagerProps<T>) {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const canEdit = session?.user?.role && canEditClientData(session.user.role);
  const cacheKey = `clients:${clientId}:${apiPath}`;
  const {
    data: items = [],
    loading,
    refresh,
  } = useCachedFetch<T[]>({
    cacheKey,
    url: `/api/clients/${clientId}/${apiPath}`,
  });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<T | null>(null);
  const [form, setForm] = useState<Record<string, string | number>>(emptyForm);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [year, setYear] = useState<WorkflowYear>(defaultServiceYear);
  const custom = useCustomTableFields({
    module: apiPath,
    clientId,
  });
  const customForm = useCustomFieldForm(custom);

  function formForYear() {
    if (yearFilter === "taxYear") {
      const field = yearField ?? "taxYear";
      return { ...emptyForm, [field]: String(year) };
    }
    return emptyForm;
  }

  function formFromItem(item: T) {
    const next: Record<string, string | number> = { ...emptyForm };
    for (const field of fields) {
      const raw = (item as Record<string, unknown>)[field.key];
      if (isModuleDateField(field) && (typeof raw === "string" || raw instanceof Date)) {
        next[field.key] = toDateInputValue(String(raw));
      } else if (raw == null) {
        next[field.key] = "";
      } else if (typeof raw === "number") {
        next[field.key] = raw;
      } else {
        next[field.key] = String(raw);
      }
    }
    return next;
  }

  function openEdit(item: T) {
    setShowForm(false);
    setEditing(item);
    setForm(formFromItem(item));
    customForm.load(item.id);
  }

  function closeEdit() {
    setEditing(null);
    customForm.clear();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = { ...form };
    for (const field of fields) {
      if (field.type === "number" && payload[field.key] !== undefined) {
        payload[field.key] = Number(payload[field.key]);
      }
    }
    const res = await fetch(`/api/clients/${clientId}/${apiPath}`, {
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
      setShowForm(false);
      closeEdit();
      setForm(formForYear());
      invalidateDeadlinePageCache();
      void refresh();
    }
  }

  async function updateStatus(id: string, status: string) {
    const ok = await confirm({ action: "update" });
    if (!ok) return;

    await fetch(`/api/clients/${clientId}/${apiPath}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, [statusKey ?? "filingStatus"]: status }),
    });
    invalidateDeadlinePageCache();
    void refresh();
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    await fetch(`/api/clients/${clientId}/${apiPath}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    invalidateDeadlinePageCache();
    void refresh();
  }

  const filteredItems = useMemo(() => {
    const rows = items.filter((item) => {
      if (yearFilter) {
        const row = item as Record<string, unknown>;
        const belongs = recordBelongsToServiceYear(
          year,
          {
            dueDate: (row[yearField ?? "dueDate"] as string | null) ?? null,
            createdAt: row.createdAt as string | undefined,
            taxYear: row[yearField ?? "taxYear"] as string | undefined,
          },
          yearFilter,
        );
        if (!belongs) return false;
      }
      const values: string[] = columns.flatMap((col) => {
        const raw = (item as Record<string, unknown>)[String(col.key)];
        return [formatCellValue(raw, col.formatType), raw == null ? "" : String(raw)];
      });
      if (statusKey) {
        const status = (item as Record<string, unknown>)[statusKey];
        const statusText = status == null ? "" : String(status);
        values.push(statusText, statusText.replace("_", " "));
      }
      values.push(...custom.searchValues(item.id));
      return matchesTableSearch(search, values);
    });
    return sortRowsByOrder(rows, tableOrder, (item) => {
      const row = item as Record<string, unknown>;
      for (const column of columns) {
        if (column.formatType === "date" || isDateFormField(String(column.key), column.label)) {
          const time = rowTime(row[String(column.key)]);
          if (time != null) return time;
        }
      }
      return (
        firstRowTime(row.dueDate, row.createdAt, row.updatedAt) ??
        (typeof row.sortOrder === "number" ? row.sortOrder : null)
      );
    });
  }, [items, search, columns, statusKey, year, yearFilter, yearField, custom, tableOrder]);

  const pdfColumns = useMemo(
    () => [
      ...columns.map((col) => ({
        header: col.label,
        cell: (item: T) => {
          const raw = (item as Record<string, unknown>)[String(col.key)];
          return formatCellValue(raw, col.formatType);
        },
      })),
      ...customFieldPdfColumns(custom),
    ],
    [columns, custom],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium">{title}</h2>
        <div className="flex items-center gap-3">
          {canEdit && (
            <Button
              onClick={() => {
                const next = !showForm;
                if (next) setForm(formForYear());
                setShowForm(next);
              }}
            >
              {showForm ? (
                "Cancel"
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add Record
                </>
              )}
            </Button>
          )}
          {yearFilter && (
            <WorkflowYearSelect value={year} onChange={setYear} />
          )}
        </div>
      </div>

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>New {title.slice(0, -1)}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
              <LockedClientNameField name={clientName} />
              {fields.map((field) => (
                <div key={field.key} className={field.type === "textarea" ? "md:col-span-2" : ""}>
                  <Label>{field.label}</Label>
                  {field.type === "textarea" ? (
                    <Textarea
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                    />
                  ) : field.type === "status" ? (
                    <Select
                      value={String(form[field.key] ?? "NOT_STARTED")}
                      onValueChange={(v) => setForm({ ...form, [field.key]: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.values(FilingStatus).map((s) => (
                          <SelectItem key={s} value={s}>
                            {s.replace("_", " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : isModuleDateField(field) ? (
                    <Input
                      type="date"
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      required={field.key === fields[0]?.key}
                    />
                  ) : (
                    <Input
                      type={field.type ?? "text"}
                      value={String(form[field.key] ?? "")}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      required={field.key === fields[0]?.key}
                    />
                  )}
                </div>
              ))}
              <div className="md:col-span-2">
                <AddCustomFieldButton custom={custom} />
              </div>
              <div className="md:col-span-2">
                <Button type="submit">Save</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit {title.slice(0, -1)}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <LockedClientNameField name={clientName} />
            {fields.map((field) => (
              <div key={field.key} className={field.type === "textarea" ? "md:col-span-2" : ""}>
                <Label>{field.label}</Label>
                {field.type === "textarea" ? (
                  <Textarea
                    value={String(form[field.key] ?? "")}
                    onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  />
                ) : field.type === "status" ? (
                  <Select
                    value={String(form[field.key] ?? "NOT_STARTED")}
                    onValueChange={(v) => setForm({ ...form, [field.key]: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.values(FilingStatus).map((s) => (
                        <SelectItem key={s} value={s}>
                          {s.replace("_", " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : isModuleDateField(field) ? (
                  <Input
                    type="date"
                    value={String(form[field.key] ?? "")}
                    onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                    required={field.key === fields[0]?.key}
                  />
                ) : (
                  <Input
                    type={field.type ?? "text"}
                    value={String(form[field.key] ?? "")}
                    onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                    required={field.key === fields[0]?.key}
                  />
                )}
              </div>
            ))}
            <div className="md:col-span-2">
              <CustomFieldEditFields
                custom={custom}
                values={customForm.values}
                onChange={customForm.setField}
              />
            </div>
            <div className="md:col-span-2 flex gap-2">
              <Button type="submit">Update</Button>
              <Button type="button" variant="outline" onClick={closeEdit}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="p-5 sm:p-6">
          <TableToolbar
            title={title}
            pdfColumns={pdfColumns}
            pdfRows={filteredItems}
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((col) => (
                  <TableHead key={String(col.key)}>{col.label}</TableHead>
                ))}
                <CustomFieldHeads custom={custom} />
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <InlineTableLoader
                  colSpan={columns.length + 1 + custom.fields.length}
                  message={`Loading ${title.toLowerCase()}...`}
                />
              ) : (
                filteredItems.map((item) => (
                <TableRow key={item.id}>
                  {columns.map((col) => {
                    const value = (item as Record<string, unknown>)[String(col.key)];
                    const text = formatCellValue(value, col.formatType);
                    return (
                      <TableCell key={String(col.key)}>
                        {isStatusField(String(col.key), col.label) ? (
                          <StatusCell value={value == null ? "" : String(value)} />
                        ) : col.formatType === "currency" ? (
                          <MoneyCell
                            value={value == null || value === "" ? null : Number(value)}
                            tone="emerald"
                          />
                        ) : (
                          text
                        )}
                      </TableCell>
                    );
                  })}
                  <CustomFieldCells custom={custom} recordId={item.id} />
                  <TableCell className="space-x-2">
                    {statusKey && (
                      <Select
                        value={String((item as Record<string, unknown>)[statusKey] ?? "")}
                        onValueChange={(v) => updateStatus(item.id, v)}
                      >
                        <SelectTrigger className="w-40 border-0 bg-transparent p-0 shadow-none focus:ring-0">
                          <SelectValue>
                            <StatusCell
                              value={formatStatusLabel(
                                String((item as Record<string, unknown>)[statusKey] ?? ""),
                              )}
                            />
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {Object.values(FilingStatus).map((s) => (
                            <SelectItem key={s} value={s}>
                              <StatusCell value={formatStatusLabel(s)} />
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                    {canEdit && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEdit(item)}
                          aria-label="Edit record"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => handleDelete(item.id)}>
                          Delete
                        </Button>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ))
              )}
              {!loading && filteredItems.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columns.length + 1 + custom.fields.length} className="text-center text-muted-foreground">
                    {items.length === 0
                      ? "No records yet."
                      : "No records match your search."}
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
