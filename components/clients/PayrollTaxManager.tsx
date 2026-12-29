"use client";

import { FormEvent, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  PaySchedule,
  PayrollStatus,
} from "@prisma/client";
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
import { MoneyCell } from "@/components/ui/money-cell";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { firstRowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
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
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import {
  PAY_SCHEDULE_OPTIONS,
  PAYROLL_STATUS_OPTIONS,
  payScheduleLabel,
  payrollStatusClassName,
  payrollStatusLabel,
} from "@/lib/payroll";
import { formatMoneyValue } from "@/lib/money-display";
import type { DizaBrand } from "@/lib/diza-brand";
import { dizaSharedCacheKey } from "@/lib/diza-shared";
import { invalidateDeadlinePageCache } from "@/lib/page-cache";
import { formatDate } from "@/lib/utils";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import {
  defaultServiceYear,
  recordBelongsToServiceYear,
  type WorkflowYear,
} from "@/lib/service-year";

type PayrollTaxRecord = {
  id: string;
  paySchedule: PaySchedule;
  dueDate: string | null;
  description: string | null;
  status: PayrollStatus;
  taxWithdrawalDate: string | null;
  ilWithholding: number;
  federal941944943: number;
  createdAt?: string;
};

const emptyForm: {
  paySchedule: PaySchedule;
  dueDate: string;
  description: string;
  status: PayrollStatus;
  taxWithdrawalDate: string;
  ilWithholding: string;
  federal941944943: string;
} = {
  paySchedule: PaySchedule.MONTHLY,
  dueDate: "",
  description: "",
  status: PayrollStatus.NOT_STARTED,
  taxWithdrawalDate: "",
  ilWithholding: "0",
  federal941944943: "0",
};

function formatCurrency(value: number) {
  return formatMoneyValue(value);
}

export function PayrollTaxManager({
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
  } = useCachedFetch<PayrollTaxRecord[]>({
    cacheKey: sharedAcrossDiza
      ? dizaSharedCacheKey("payroll-tax", dizaBrand ?? "taco-bell")
      : `clients:${clientId}:payroll-tax`,
    url: `/api/clients/${clientId}/payroll-tax`,
  });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PayrollTaxRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState<WorkflowYear>(defaultServiceYear);
  const custom = useCustomTableFields({
    module: "payroll-tax",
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

  function openEdit(record: PayrollTaxRecord) {
    setError("");
    setEditing(record);
    setForm({
      paySchedule: record.paySchedule,
      dueDate: record.dueDate ? record.dueDate.slice(0, 10) : "",
      description: record.description ?? "",
      status: record.status,
      taxWithdrawalDate: record.taxWithdrawalDate
        ? record.taxWithdrawalDate.slice(0, 10)
        : "",
      ilWithholding: String(record.ilWithholding),
      federal941944943: String(record.federal941944943),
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
      description: form.description || null,
      status: form.status,
      taxWithdrawalDate: form.taxWithdrawalDate || null,
      ilWithholding: Number(form.ilWithholding) || 0,
      federal941944943: Number(form.federal941944943) || 0,
    };

    const res = await fetch(`/api/clients/${clientId}/payroll-tax`, {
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
      typeof data.error === "string"
        ? data.error
        : "Failed to save payroll tax record."
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch(`/api/clients/${clientId}/payroll-tax`, {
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
        formatDate(record.taxWithdrawalDate),
        record.taxWithdrawalDate?.slice(0, 10) ?? "",
        formatCurrency(record.ilWithholding),
        String(record.ilWithholding),
        formatCurrency(record.federal941944943),
        String(record.federal941944943),
        ...custom.searchValues(record.id),
      ]);
    });
    return sortRowsByOrder(rows, tableOrder, (record) =>
      firstRowTime(record.dueDate, record.taxWithdrawalDate),
    );
  }, [records, search, year, custom, tableOrder]);

  const pdfColumns = [
    {
      header: "Pay Scheduled",
      cell: (r: PayrollTaxRecord) => payScheduleLabel(r.paySchedule),
    },
    { header: "Pay Due Date", cell: (r: PayrollTaxRecord) => formatDate(r.dueDate) },
    { header: "Description", cell: (r: PayrollTaxRecord) => r.description ?? "—" },
    { header: "Status", cell: (r: PayrollTaxRecord) => payrollStatusLabel(r.status) },
    {
      header: "Tax Withdrawal Date",
      cell: (r: PayrollTaxRecord) => formatDate(r.taxWithdrawalDate),
    },
    {
      header: "IL Withholding",
      cell: (r: PayrollTaxRecord) => formatCurrency(r.ilWithholding),
    },
    {
      header: "Federal 941/944/943",
      cell: (r: PayrollTaxRecord) => formatCurrency(r.federal941944943),
    },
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
        <Label htmlFor="pt-dueDate">Pay Due Date</Label>
        <Input
          id="pt-dueDate"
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
      <div className="space-y-2">
        <Label htmlFor="pt-taxWithdrawalDate">Tax Withdrawal Date</Label>
        <Input
          id="pt-taxWithdrawalDate"
          type="date"
          value={form.taxWithdrawalDate}
          onChange={(e) => setForm({ ...form, taxWithdrawalDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pt-ilWithholding">IL Withholding</Label>
        <Input
          id="pt-ilWithholding"
          type="number"
          step="0.01"
          min="0"
          value={form.ilWithholding}
          onChange={(e) => setForm({ ...form, ilWithholding: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pt-federal941944943">Federal 941/944/943</Label>
        <Input
          id="pt-federal941944943"
          type="number"
          step="0.01"
          min="0"
          value={form.federal941944943}
          onChange={(e) =>
            setForm({ ...form, federal941944943: e.target.value })
          }
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="pt-description">Description</Label>
        <Textarea
          id="pt-description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Payroll tax notes or details..."
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium">Payroll Tax Records</h2>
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
            <CardTitle>New Payroll Tax Record</CardTitle>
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
            <DialogTitle>Edit Payroll Tax Record</DialogTitle>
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
            title="Payroll Tax Records"
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap text-white">
                  Pay Scheduled
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Pay Due Date
                </TableHead>
                <TableHead className="min-w-[140px] text-white">
                  Description
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Status
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Tax Withdrawal Date
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  IL Withholding
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Federal 941/944/943
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <InlineTableLoader colSpan={8 + custom.fields.length} message="Loading payroll tax records..." />
              ) : (
                filteredRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="whitespace-nowrap">
                      {payScheduleLabel(record.paySchedule)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(record.dueDate)}
                    </TableCell>
                    <TableCell>{record.description ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <StatusCell value={payrollStatusLabel(record.status)} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(record.taxWithdrawalDate)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <MoneyCell value={record.ilWithholding} tone="teal" />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                    <MoneyCell value={record.federal941944943} tone="indigo" />
                  </TableCell>
                  <CustomFieldCells custom={custom} recordId={record.id} />
                  <TableCell>
                      {canEdit && (
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(record)}
                          >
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
                  <TableCell
                    colSpan={8 + custom.fields.length}
                    className="text-center text-muted-foreground"
                  >
                    {records.length === 0
                      ? "No payroll tax records yet."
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
