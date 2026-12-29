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
import { CrmClientSelect, toCrmClientOption } from "@/components/ui/crm-client-select";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { StatusCell } from "@/components/ui/status-cell";
import { MoneyCell } from "@/components/ui/money-cell";
import { matchesTableSearch } from "@/lib/table-search";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { readPageCache } from "@/lib/page-cache";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import {
  DEFAULT_WORKFLOW_YEAR,
  WORK_LOG_YEARS,
  workLogCacheKey,
  type WorkLogYear,
} from "@/lib/workflow-years";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  fromDateInputValue,
  toDateInputValue,
} from "@/lib/pto-sheet";
import {
  WORK_LOG_ADMIN_NAMES,
  WORK_LOG_BILLING_STATUSES,
  WORK_LOG_INVOICE_STATUSES,
  type WorkLogAdminName,
} from "@/lib/additional-work-log";

type WorkLog = {
  id: string;
  sortOrder: number;
  workDate: string;
  personnel: string;
  clientName: string;
  clientId: string | null;
  descriptionOfWork: string;
  amountPaidByPta: string;
  billingStatus: string;
  invoiceStatus: string;
  invoiceAmountPta: string;
  remarks: string | null;
};

type Client = { id: string; name: string; companyName?: string | null };

const emptyForm = {
  workDate: "",
  personnel: "" as WorkLogAdminName | "",
  clientId: "",
  clientName: "",
  descriptionOfWork: "",
  amountPaidByPta: "",
  billingStatus: WORK_LOG_BILLING_STATUSES[0] as (typeof WORK_LOG_BILLING_STATUSES)[number],
  invoiceStatus: WORK_LOG_INVOICE_STATUSES[1] as (typeof WORK_LOG_INVOICE_STATUSES)[number],
  invoiceAmountPta: "",
  remarks: "",
};

function isAdminName(value: string): value is WorkLogAdminName {
  return WORK_LOG_ADMIN_NAMES.includes(value as WorkLogAdminName);
}

function normalizeBillingStatus(
  value: string,
): (typeof WORK_LOG_BILLING_STATUSES)[number] {
  if (value === "Not Required" || value === "Billing not Req") {
    return "Not Required";
  }
  return "Required";
}

function normalizeInvoiceStatus(
  value: string,
): (typeof WORK_LOG_INVOICE_STATUSES)[number] {
  return value === "Not Invoiced" ? "Not Invoiced" : "Invoiced";
}

function displayCell(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}


export default function AdditionalWorkLogPage() {
  const confirm = useConfirm();
  const cachedClients = readPageCache<Client[]>(clientsPageCacheKey());
  const [clients, setClients] = useState<Client[]>(
    cachedClients?.map(toCrmClientOption) ?? [],
  );
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<WorkLog | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [year, setYear] = useState<WorkLogYear>(DEFAULT_WORKFLOW_YEAR);
  const custom = useCustomTableFields({ module: "additional-work-log" });
  const customForm = useCustomFieldForm(custom);
  const {
    data: logs = [],
    loading,
    refresh,
  } = useCachedFetch<WorkLog[]>({
    cacheKey: workLogCacheKey(year),
    url: `/api/workflow/additional-work-log?year=${year}`,
  });

  useEffect(() => {
    setForm(emptyForm);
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

  const filteredLogs = useMemo(() => {
    const rows = logs.filter((log) =>
      matchesTableSearch(search, [
        log.workDate,
        log.personnel,
        log.clientName,
        log.descriptionOfWork,
        log.amountPaidByPta,
        log.billingStatus,
        log.invoiceStatus,
        log.invoiceAmountPta,
        log.remarks ?? "",
        ...custom.searchValues(log.id),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (log) => rowTime(log.workDate));
  }, [logs, search, custom, tableOrder]);

  const workLogPdfColumns = [
    { header: "Date", cell: (log: WorkLog) => displayCell(log.workDate) },
    { header: "Admin Name", cell: (log: WorkLog) => displayCell(log.personnel) },
    { header: "Client Name", cell: (log: WorkLog) => displayCell(log.clientName) },
    {
      header: "Description of Work",
      cell: (log: WorkLog) => displayCell(log.descriptionOfWork),
    },
    {
      header: "Amount Paid by PTA",
      cell: (log: WorkLog) => displayCell(log.amountPaidByPta),
    },
    { header: "Billing Status", cell: (log: WorkLog) => displayCell(log.billingStatus) },
    { header: "Invoice Status", cell: (log: WorkLog) => displayCell(log.invoiceStatus) },
    {
      header: "Invoice Amount (PTA)",
      cell: (log: WorkLog) => displayCell(log.invoiceAmountPta),
    },
    { header: "Remarks", cell: (log: WorkLog) => displayCell(log.remarks) },
    ...customFieldPdfColumns(custom),
  ];

  function resetForm() {
    setForm(emptyForm);
    setShowForm(false);
    setEditing(null);
    customForm.clear();
  }

  function openEdit(log: WorkLog) {
    setEditing(log);
    setForm({
      workDate: toDateInputValue(log.workDate),
      personnel: isAdminName(log.personnel) ? log.personnel : "",
      clientId: log.clientId ?? "",
      clientName: log.clientName,
      descriptionOfWork: log.descriptionOfWork,
      amountPaidByPta: log.amountPaidByPta,
      billingStatus: normalizeBillingStatus(log.billingStatus),
      invoiceStatus: normalizeInvoiceStatus(log.invoiceStatus),
      invoiceAmountPta: log.invoiceAmountPta,
      remarks: log.remarks ?? "",
    });
    customForm.load(log.id);
  }

  function handleClientChange(clientId: string) {
    const client = clients.find((c) => c.id === clientId);
    setForm((prev) => ({
      ...prev,
      clientId,
      clientName: client?.name ?? prev.clientName,
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.personnel) return;
    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      year,
      workDate: fromDateInputValue(form.workDate),
      personnel: form.personnel,
      clientName: form.clientName,
      clientId: form.clientId || undefined,
      descriptionOfWork: form.descriptionOfWork,
      amountPaidByPta: form.amountPaidByPta,
      billingStatus: form.billingStatus,
      invoiceStatus: form.invoiceStatus,
      invoiceAmountPta: form.invoiceAmountPta,
      remarks: form.remarks || undefined,
    };

    const res = await fetch("/api/workflow/additional-work-log", {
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

    const res = await fetch("/api/workflow/additional-work-log", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await refresh();
  }

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="workDate">Date</Label>
        <Input
          id="workDate"
          type="date"
          value={form.workDate}
          onChange={(e) => setForm({ ...form, workDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="personnel">Admin Name</Label>
        <Select
          value={form.personnel}
          onValueChange={(v) => setForm({ ...form, personnel: v as WorkLogAdminName })}
          required
        >
          <SelectTrigger id="personnel">
            <SelectValue placeholder="Select admin name" />
          </SelectTrigger>
          <SelectContent>
            {WORK_LOG_ADMIN_NAMES.map((name) => (
              <SelectItem key={name} value={name}>
                {name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="client">Client Name</Label>
        <CrmClientSelect
          id="client"
          clients={clients}
          value={form.clientId}
          onValueChange={handleClientChange}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="clientNameManual">Client Name (manual)</Label>
        <Input
          id="clientNameManual"
          required
          value={form.clientName}
          onChange={(e) => setForm({ ...form, clientName: e.target.value, clientId: "" })}
          placeholder="Type client name (used when not in CRM list)"
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="descriptionOfWork">Description of Work</Label>
        <Textarea
          id="descriptionOfWork"
          required
          value={form.descriptionOfWork}
          onChange={(e) => setForm({ ...form, descriptionOfWork: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="amountPaidByPta">Amount Paid by PTA</Label>
        <Input
          id="amountPaidByPta"
          value={form.amountPaidByPta}
          onChange={(e) => setForm({ ...form, amountPaidByPta: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="billingStatus">Billing Status</Label>
        <Select
          value={form.billingStatus}
          onValueChange={(value) =>
            setForm({
              ...form,
              billingStatus: value as (typeof WORK_LOG_BILLING_STATUSES)[number],
            })
          }
        >
          <SelectTrigger id="billingStatus">
            <SelectValue placeholder="Select billing status" />
          </SelectTrigger>
          <SelectContent>
            {WORK_LOG_BILLING_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="invoiceStatus">Invoice Status</Label>
        <Select
          value={form.invoiceStatus}
          onValueChange={(value) =>
            setForm({
              ...form,
              invoiceStatus: value as (typeof WORK_LOG_INVOICE_STATUSES)[number],
            })
          }
        >
          <SelectTrigger id="invoiceStatus">
            <SelectValue placeholder="Select invoice status" />
          </SelectTrigger>
          <SelectContent>
            {WORK_LOG_INVOICE_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="invoiceAmountPta">Invoice Amount (PTA)</Label>
        <Input
          id="invoiceAmountPta"
          value={form.invoiceAmountPta}
          onChange={(e) => setForm({ ...form, invoiceAmountPta: e.target.value })}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="remarks">Remarks</Label>
        <Textarea
          id="remarks"
          value={form.remarks}
          onChange={(e) => setForm({ ...form, remarks: e.target.value })}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Additional Work Log</h1>
          <p className="page-subtitle">
            Track additional client work, billing, and invoice details
            {!loading && logs.length > 0 && (
              <span className="ml-1">({logs.length} records for {year})</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <WorkflowYearSelect
            value={year}
            onChange={setYear}
            years={WORK_LOG_YEARS}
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
            <CardTitle>New Work Log Record</CardTitle>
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Work Log Record</DialogTitle>
            {editing && !isAdminName(editing.personnel) && (
              <p className="text-sm text-muted-foreground">
                Previous admin name: {editing.personnel}. Select Samiya, Anjali, Rafiq, or Usama to save.
              </p>
            )}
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
            title={`Additional Work Log ${year}`}
            pdfColumns={workLogPdfColumns}
            pdfRows={filteredLogs}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            className="max-w-none"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap text-white">Date</TableHead>
                <TableHead className="whitespace-nowrap text-white">Admin Name</TableHead>
                <TableHead className="whitespace-nowrap text-white">Client Name</TableHead>
                <TableHead className="min-w-[180px] text-white">Description of Work</TableHead>
                <TableHead className="whitespace-nowrap text-white">Amount Paid by PTA</TableHead>
                <TableHead className="whitespace-nowrap text-white">Billing Status</TableHead>
                <TableHead className="whitespace-nowrap text-white">Invoice Status</TableHead>
                <TableHead className="whitespace-nowrap text-white">Invoice Amount (PTA)</TableHead>
                <TableHead className="min-w-[120px] text-white">Remarks</TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && logs.length === 0 ? (
                <InlineTableLoader colSpan={10 + custom.fields.length} message="Loading work log records..." />
              ) : (
                filteredLogs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell className="whitespace-nowrap">{displayCell(log.workDate)}</TableCell>
                  <TableCell>{displayCell(log.personnel)}</TableCell>
                  <TableCell className={tableNameClassName}>{displayCell(log.clientName)}</TableCell>
                  <TableCell>{displayCell(log.descriptionOfWork)}</TableCell>
                  <TableCell>
                    <MoneyCell value={log.amountPaidByPta} tone="emerald" />
                  </TableCell>
                  <TableCell><StatusCell value={log.billingStatus} /></TableCell>
                  <TableCell><StatusCell value={log.invoiceStatus} /></TableCell>
                  <TableCell>
                    <MoneyCell value={log.invoiceAmountPta} tone="navy" />
                  </TableCell>
                  <TableCell>{displayCell(log.remarks)}</TableCell>
                  <CustomFieldCells custom={custom} recordId={log.id} />
                  <TableCell>
                    <div className="flex gap-1">
                      <Button size="icon" variant="ghost" onClick={() => openEdit(log)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() => handleDelete(log.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
              )}
              {!loading && filteredLogs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={10 + custom.fields.length} className="text-center text-muted-foreground">
                    {logs.length === 0
                      ? `No work log records for ${year} yet. Click "Add Record" to create one.`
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
