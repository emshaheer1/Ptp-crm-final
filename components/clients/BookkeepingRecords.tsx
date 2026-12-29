"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  BookkeepingRecordStatus,
  BookkeepingSchedule,
} from "@prisma/client";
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
  tableNameClassName,
} from "@/components/ui/table";
import { useConfirm } from "@/components/ui/confirm-provider";
import { InlineTableLoader } from "@/components/ui/loading";
import { StatusCell } from "@/components/ui/status-cell";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  BOOKKEEPING_RECORD_STATUS_OPTIONS,
  BOOKKEEPING_SCHEDULE_OPTIONS,
  bookkeepingRecordStatusClassName,
  bookkeepingRecordStatusLabel,
  bookkeepingScheduleLabel,
  isDescriptionRequired,
} from "@/lib/bookkeeping-records";
import { formatDate } from "@/lib/utils";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import { invalidateDeadlinePageCache, isPageCacheFresh, writePageCache } from "@/lib/page-cache";
import { LockedClientNameField } from "@/components/clients/LockedClientNameField";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { recordBelongsToServiceYear, type WorkflowYear } from "@/lib/service-year";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";

type BookkeepingRecord = {
  id: string;
  clientName: string;
  clientId: string | null;
  schedule: BookkeepingSchedule;
  dueDate: string | null;
  status: BookkeepingRecordStatus;
  description: string | null;
  createdAt?: string;
};

const emptyForm: {
  clientId: string;
  clientName: string;
  schedule: BookkeepingSchedule;
  dueDate: string;
  status: BookkeepingRecordStatus;
  description: string;
} = {
  clientId: "",
  clientName: "",
  schedule: BookkeepingSchedule.MONTHLY,
  dueDate: "",
  status: BookkeepingRecordStatus.NOT_STARTED,
  description: "",
};

export function BookkeepingRecords({
  clientId,
  clientName,
  year,
  onYearChange,
}: {
  clientId: string;
  clientName: string;
  year?: WorkflowYear;
  onYearChange?: (year: WorkflowYear) => void;
}) {
  const confirm = useConfirm();
  const cacheKey = `bookkeeping:records:${clientId}`;
  const recordsUrl = `/api/bookkeeping/records?clientId=${clientId}`;
  const cachedRecords = usePageCacheSnapshot<BookkeepingRecord[]>(cacheKey);
  const [records, setRecords] = useState<BookkeepingRecord[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BookkeepingRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const custom = useCustomTableFields({
    module: "bookkeeping",
    clientId,
  });
  const customForm = useCustomFieldForm(custom);

  const displayRecords = records ?? cachedRecords ?? [];

  function commitRecords(next: BookkeepingRecord[]) {
    writePageCache(cacheKey, next);
    setRecords(next);
  }

  function defaultForm() {
    return { ...emptyForm, clientId, clientName };
  }

  async function load() {
    setLoading(true);
    const res = await fetch(recordsUrl, { cache: "no-store" });
    if (res.ok) {
      commitRecords(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    if (!cachedRecords || !isPageCacheFresh(cacheKey)) {
      void load();
    }
    // Mount-only: seed from cache snapshot; revalidate when cold/stale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setForm(defaultForm());
    setShowForm(false);
    setEditing(null);
    setError("");
    customForm.clear();
  }

  function openEdit(record: BookkeepingRecord) {
    setError("");
    setEditing(record);
    setForm({
      clientId: record.clientId ?? "",
      clientName: record.clientName,
      schedule: record.schedule,
      dueDate: record.dueDate ? record.dueDate.slice(0, 10) : "",
      status: record.status,
      description: record.description ?? "",
    });
    customForm.load(record.id);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.clientName.trim()) {
      setError("Client name is required.");
      return;
    }

    if (isDescriptionRequired(form.status) && !form.description.trim()) {
      setError("Description is required when status is Pending or Not Started.");
      return;
    }

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      clientId,
      clientName,
      schedule: form.schedule,
      dueDate: form.dueDate || null,
      status: form.status,
      description: form.description.trim() || null,
    };

    const res = await fetch("/api/bookkeeping/records", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
    });

    if (res.ok) {
      const saved: BookkeepingRecord = await res.json();
      if (editing) {
        await customForm.save(saved.id);
        commitRecords(displayRecords.map((r) => (r.id === saved.id ? saved : r)));
      } else {
        await custom.applyPendingValues(saved.id);
        commitRecords([saved, ...displayRecords]);
      }
      invalidateDeadlinePageCache();
      resetForm();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(
      typeof data.error === "string"
        ? data.error
        : "Failed to save bookkeeping record."
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch("/api/bookkeeping/records", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      commitRecords(displayRecords.filter((r) => r.id !== id));
      invalidateDeadlinePageCache();
    }
  }

  const descriptionRequired = isDescriptionRequired(form.status);

  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");

  const filteredRecords = useMemo(() => {
    const rows = displayRecords.filter((record) => {
      if (year && !recordBelongsToServiceYear(year, record)) return false;
      return matchesTableSearch(search, [
        record.clientName,
        bookkeepingScheduleLabel(record.schedule),
        record.schedule,
        formatDate(record.dueDate),
        record.dueDate?.slice(0, 10) ?? "",
        bookkeepingRecordStatusLabel(record.status),
        record.status,
        record.description ?? "",
        ...custom.searchValues(record.id),
      ]);
    });
    return sortRowsByOrder(rows, tableOrder, (record) => rowTime(record.dueDate));
  }, [displayRecords, search, year, custom, tableOrder]);

  const pdfColumns = [
    { header: "Client Name", cell: (r: BookkeepingRecord) => r.clientName },
    {
      header: "Scheduled",
      cell: (r: BookkeepingRecord) => bookkeepingScheduleLabel(r.schedule),
    },
    {
      header: "Due Date",
      cell: (r: BookkeepingRecord) => formatDate(r.dueDate),
    },
    {
      header: "Status",
      cell: (r: BookkeepingRecord) => bookkeepingRecordStatusLabel(r.status),
    },
    { header: "Description", cell: (r: BookkeepingRecord) => r.description ?? "—" },
    ...customFieldPdfColumns(custom),
  ];

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <LockedClientNameField name={form.clientName} />
      <div className="space-y-2">
        <Label>Scheduled</Label>
        <Select
          value={form.schedule}
          onValueChange={(v) =>
            setForm({ ...form, schedule: v as BookkeepingSchedule })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BOOKKEEPING_SCHEDULE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="bk-dueDate">Due Date</Label>
        <Input
          id="bk-dueDate"
          type="date"
          value={form.dueDate}
          onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Status</Label>
        <Select
          value={form.status}
          onValueChange={(v) =>
            setForm({ ...form, status: v as BookkeepingRecordStatus })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {BOOKKEEPING_RECORD_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <span className={bookkeepingRecordStatusClassName(option.value)}>
                  {option.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="bk-description">
          Description
          {descriptionRequired && (
            <span className="ml-1 text-red-600">*</span>
          )}
        </Label>
        <Textarea
          id="bk-description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder={
            descriptionRequired
              ? "Required for Pending and Not Started"
              : "Optional notes..."
          }
          required={descriptionRequired}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-medium">Bookkeeping Records</h2>
          <p className="text-muted-foreground">
            Track scheduled bookkeeping work for {clientName}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => {
              setEditing(null);
              setForm(defaultForm());
              setError("");
              setShowForm(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
          {year != null && onYearChange && (
            <WorkflowYearSelect value={year} onChange={onYearChange} />
          )}
        </div>
      </div>

      {showForm && !editing && (
        <Card>
          <CardHeader>
            <CardTitle>New Bookkeeping Record</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {formFields}
              {error && <p className="text-sm text-red-600">{error}</p>}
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Bookkeeping Record</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formFields}
            {error && <p className="text-sm text-red-600">{error}</p>}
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
            title="Bookkeeping Records"
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap text-white">
                  Client Name
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Scheduled
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Due Date
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Status
                </TableHead>
                <TableHead className="min-w-[180px] text-white">
                  Description
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && displayRecords.length === 0 ? (
                <InlineTableLoader
                  colSpan={6 + custom.fields.length}
                  message="Loading bookkeeping records..."
                />
              ) : (
                filteredRecords.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className={`whitespace-nowrap ${tableNameClassName}`}>
                    {record.clientName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {bookkeepingScheduleLabel(record.schedule)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(record.dueDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <StatusCell value={bookkeepingRecordStatusLabel(record.status)} />
                  </TableCell>
                  <TableCell>{record.description ?? "—"}</TableCell>
                  <CustomFieldCells custom={custom} recordId={record.id} />
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => openEdit(record)}
                        aria-label="Edit record"
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() => handleDelete(record.id)}
                        aria-label="Delete record"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
              )}
              {!(loading && displayRecords.length === 0) && filteredRecords.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={6 + custom.fields.length}
                    className="text-center text-muted-foreground"
                  >
                    {displayRecords.length === 0
                      ? 'No bookkeeping records yet. Click "Add Record" to create one.'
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
