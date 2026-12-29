"use client";

import { FormEvent, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PaySchedule, PayrollStatus } from "@prisma/client";
import { useSession } from "next-auth/react";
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
import { StatusCell } from "@/components/ui/status-cell";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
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
import {
  PAY_SCHEDULE_OPTIONS,
  PAYROLL_STATUS_OPTIONS,
  payScheduleLabel,
  payrollStatusClassName,
  payrollStatusLabel,
} from "@/lib/payroll";
import type { DizaBrand } from "@/lib/diza-brand";
import { dizaSharedCacheKey } from "@/lib/diza-shared";
import { invalidateDeadlinePageCache } from "@/lib/page-cache";
import { formatDate } from "@/lib/utils";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import {
  defaultServiceYear,
  recordBelongsToServiceYear,
  type WorkflowYear,
} from "@/lib/service-year";


type PayrollRecord = {
  id: string;
  paySchedule: PaySchedule;
  dueDate: string | null;
  description: string | null;
  status: PayrollStatus;
  createdAt?: string;
};

const emptyForm: {
  paySchedule: PaySchedule;
  dueDate: string;
  description: string;
  status: PayrollStatus;
} = {
  paySchedule: PaySchedule.MONTHLY,
  dueDate: "",
  description: "",
  status: PayrollStatus.NOT_STARTED,
};

export function PayrollManager({
  clientId,
  clientName,
  sharedAcrossDiza = false,
  dizaBrand,
}: {
  clientId: string;
  clientName: string;
  sharedAcrossDiza?: boolean;
  dizaBrand?: DizaBrand;
}) {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const canEdit = session?.user?.role && canEditClientData(session.user.role);
  const {
    data: records = [],
    loading,
    refresh,
  } = useCachedFetch<PayrollRecord[]>({
    cacheKey: sharedAcrossDiza
      ? dizaSharedCacheKey("payroll", dizaBrand ?? "taco-bell")
      : `clients:${clientId}:payroll`,
    url: `/api/clients/${clientId}/payroll`,
  });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PayrollRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState<WorkflowYear>(defaultServiceYear);
  const custom = useCustomTableFields({
    module: "payroll",
    clientId,
  });
  const customForm = useCustomFieldForm(custom);

  function resetForm() {
    setForm(emptyForm);
    setShowForm(false);
    setEditing(null);
    setError("");
    customForm.clear();
  }

  function openEdit(record: PayrollRecord) {
    setError("");
    setEditing(record);
    setForm({
      paySchedule: record.paySchedule,
      dueDate: record.dueDate ? record.dueDate.slice(0, 10) : "",
      description: record.description ?? "",
      status: record.status,
    });
    customForm.load(record.id);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const recordId = editing?.id;
    const payload = {
      paySchedule: form.paySchedule,
      dueDate: form.dueDate || null,
      description: form.description,
      status: form.status,
    };

    const res = await fetch(`/api/clients/${clientId}/payroll`, {
      method: recordId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(recordId ? { id: recordId, ...payload } : payload),
    });

    if (res.ok) {
      const saved = await res.json().catch(() => null);
      if (recordId) await customForm.save(recordId);
      else if (saved?.id) await custom.applyPendingValues(saved.id);
      invalidateDeadlinePageCache();
      void refresh();
      resetForm();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(
      typeof data.error === "string" ? data.error : "Failed to save payroll record."
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch(`/api/clients/${clientId}/payroll`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      invalidateDeadlinePageCache();
      void refresh();
    }
  }

  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");

  const filteredRecords = useMemo(() => {
    const rows = records.filter((record) => {
      if (!recordBelongsToServiceYear(year, record)) return false;
      return matchesTableSearch(search, [
        payScheduleLabel(record.paySchedule),
        record.paySchedule,
        formatDate(record.dueDate),
        record.dueDate?.slice(0, 10) ?? "",
        record.description ?? "",
        payrollStatusLabel(record.status),
        record.status,
        ...custom.searchValues(record.id),
      ]);
    });
    return sortRowsByOrder(rows, tableOrder, (record) => rowTime(record.dueDate));
  }, [records, search, year, custom, tableOrder]);

  const pdfColumns = [
    {
      header: "Pay Scheduled",
      cell: (r: PayrollRecord) => payScheduleLabel(r.paySchedule),
    },
    { header: "Pay Due Date", cell: (r: PayrollRecord) => formatDate(r.dueDate) },
    { header: "Description", cell: (r: PayrollRecord) => r.description ?? "—" },
    { header: "Status", cell: (r: PayrollRecord) => payrollStatusLabel(r.status) },
    ...customFieldPdfColumns(custom),
  ];

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <LockedClientNameField name={clientName} />
      <div className="space-y-2">
        <Label>Pay Scheduled</Label>
        <Select
          value={form.paySchedule}
          onValueChange={(v) => setForm({ ...form, paySchedule: v as PaySchedule })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAY_SCHEDULE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="dueDate">Pay Due Date</Label>
        <Input
          id="dueDate"
          type="date"
          value={form.dueDate}
          onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label>Status</Label>
        <Select
          value={form.status}
          onValueChange={(v) => setForm({ ...form, status: v as PayrollStatus })}
        >
          <SelectTrigger>
            <SelectValue>
              <span className={payrollStatusClassName(form.status)}>
                {payrollStatusLabel(form.status)}
              </span>
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {PAYROLL_STATUS_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <span className={payrollStatusClassName(option.value)}>
                  {option.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Payroll notes or details..."
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium">Payroll Records</h2>
        <div className="flex items-center gap-3">
          {canEdit && (
            <Button
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Record
            </Button>
          )}
          <WorkflowYearSelect value={year} onChange={setYear} />
        </div>
      </div>

      {showForm && !editing && (
        <Card>
          <CardHeader>
            <CardTitle>New Payroll Record</CardTitle>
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
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Payroll Record</DialogTitle>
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
            title="Payroll Records"
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="text-white">Pay Scheduled</TableHead>
                <TableHead className="text-white">Pay Due Date</TableHead>
                <TableHead className="min-w-[160px] text-white">Description</TableHead>
                <TableHead className="text-white">Status</TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <InlineTableLoader colSpan={5 + custom.fields.length} message="Loading payroll records..." />
              ) : (
                filteredRecords.map((record) => (
                <TableRow key={record.id}>
                  <TableCell>{payScheduleLabel(record.paySchedule)}</TableCell>
                  <TableCell>{formatDate(record.dueDate)}</TableCell>
                  <TableCell>{record.description ?? "—"}</TableCell>
                  <TableCell>
                    <StatusCell value={payrollStatusLabel(record.status)} />
                  </TableCell>
                  <CustomFieldCells custom={custom} recordId={record.id} />
                  <TableCell>
                    {canEdit && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(record)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => handleDelete(record.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
              )}
              {!loading && filteredRecords.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5 + custom.fields.length} className="text-center text-muted-foreground">
                    {records.length === 0
                      ? "No payroll records yet."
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
