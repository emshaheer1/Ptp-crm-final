"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { BookkeepingSchedule } from "@prisma/client";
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
import { MoneyCell } from "@/components/ui/money-cell";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import {
  SALES_TAX_SCHEDULE_OPTIONS,
  salesTaxScheduleLabel,
} from "@/lib/sales-tax";
import { formatMoneyValue } from "@/lib/money-display";
import { formatDate } from "@/lib/utils";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import type { DizaBrand } from "@/lib/diza-brand";
import { dizaSharedCacheKey } from "@/lib/diza-shared";
import { invalidateDeadlinePageCache, isPageCacheFresh, writePageCache } from "@/lib/page-cache";
import { LockedClientNameField } from "@/components/clients/LockedClientNameField";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import { WorkflowYearSelect } from "@/components/workflow/workflow-year-select";
import {
  defaultServiceYear,
  recordBelongsToServiceYear,
  type WorkflowYear,
} from "@/lib/service-year";

type SalesTaxRecord = {
  id: string;
  clientName: string;
  clientId: string | null;
  schedule: BookkeepingSchedule;
  dueDate: string | null;
  st1: number;
  villageTax: number;
  foodBeverageTax: number;
  restaurantTax: number;
  softDrinkTax: number;
  createdAt?: string;
};

const emptyForm: {
  clientId: string;
  clientName: string;
  schedule: BookkeepingSchedule;
  dueDate: string;
  st1: string;
  villageTax: string;
  foodBeverageTax: string;
  restaurantTax: string;
  softDrinkTax: string;
} = {
  clientId: "",
  clientName: "",
  schedule: BookkeepingSchedule.MONTHLY,
  dueDate: "",
  st1: "0",
  villageTax: "0",
  foodBeverageTax: "0",
  restaurantTax: "0",
  softDrinkTax: "0",
};

function formatCurrency(value: number) {
  return formatMoneyValue(value);
}

function parseAmount(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function SalesTaxRecords({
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
  const confirm = useConfirm();
  const cacheKey = sharedAcrossDiza
    ? dizaSharedCacheKey("sales-tax", dizaBrand ?? "taco-bell")
    : `sales-tax:records:${clientId}`;
  const recordsUrl = `/api/sales-tax/records?clientId=${clientId}`;
  const cachedRecords = usePageCacheSnapshot<SalesTaxRecord[]>(cacheKey);
  const [records, setRecords] = useState<SalesTaxRecord[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SalesTaxRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [year, setYear] = useState<WorkflowYear>(defaultServiceYear);
  const custom = useCustomTableFields({
    module: "sales-tax",
    clientId,
  });
  const customForm = useCustomFieldForm(custom);

  const displayRecords = records ?? cachedRecords ?? [];

  function commitRecords(next: SalesTaxRecord[]) {
    writePageCache(cacheKey, next);
    setRecords(next);
  }

  function defaultForm() {
    return { ...emptyForm, clientId, clientName };
  }

  const filteredRecords = useMemo(() => {
    const rows = displayRecords.filter((record) => {
      if (!recordBelongsToServiceYear(year, record)) return false;
      return matchesTableSearch(search, [
        record.clientName,
        salesTaxScheduleLabel(record.schedule),
        record.schedule,
        formatDate(record.dueDate),
        record.dueDate?.slice(0, 10) ?? "",
        formatCurrency(record.st1),
        String(record.st1),
        formatCurrency(record.villageTax),
        String(record.villageTax),
        formatCurrency(record.foodBeverageTax),
        String(record.foodBeverageTax),
        formatCurrency(record.restaurantTax),
        String(record.restaurantTax),
        formatCurrency(record.softDrinkTax),
        String(record.softDrinkTax),
        ...custom.searchValues(record.id),
      ]);
    });
    return sortRowsByOrder(rows, tableOrder, (record) => rowTime(record.dueDate));
  }, [displayRecords, search, year, custom, tableOrder]);

  const pdfColumns = [
    { header: "Client Name", cell: (r: SalesTaxRecord) => r.clientName },
    {
      header: "Sales Tax Scheduled",
      cell: (r: SalesTaxRecord) => salesTaxScheduleLabel(r.schedule),
    },
    { header: "Due Date", cell: (r: SalesTaxRecord) => formatDate(r.dueDate) },
    { header: "ST1", cell: (r: SalesTaxRecord) => formatCurrency(r.st1) },
    { header: "Village Tax", cell: (r: SalesTaxRecord) => formatCurrency(r.villageTax) },
    {
      header: "Food & Beverage Tax",
      cell: (r: SalesTaxRecord) => formatCurrency(r.foodBeverageTax),
    },
    {
      header: "Restaurant Tax",
      cell: (r: SalesTaxRecord) => formatCurrency(r.restaurantTax),
    },
    {
      header: "Soft Drink Tax",
      cell: (r: SalesTaxRecord) => formatCurrency(r.softDrinkTax),
    },
    ...customFieldPdfColumns(custom),
  ];

  async function load() {
    setLoading(true);
    const res = await fetch(recordsUrl, { cache: "no-store" });
    if (res.ok) commitRecords(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    if (!cachedRecords || !isPageCacheFresh(cacheKey)) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setForm(defaultForm());
    setShowForm(false);
    setEditing(null);
    setError("");
    customForm.clear();
  }

  function openEdit(record: SalesTaxRecord) {
    setError("");
    setEditing(record);
    setForm({
      clientId: record.clientId ?? "",
      clientName: record.clientName,
      schedule: record.schedule,
      dueDate: record.dueDate ? record.dueDate.slice(0, 10) : "",
      st1: String(record.st1),
      villageTax: String(record.villageTax),
      foodBeverageTax: String(record.foodBeverageTax),
      restaurantTax: String(record.restaurantTax),
      softDrinkTax: String(record.softDrinkTax),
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

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      clientId,
      clientName,
      schedule: form.schedule,
      dueDate: form.dueDate || null,
      st1: parseAmount(form.st1),
      villageTax: parseAmount(form.villageTax),
      foodBeverageTax: parseAmount(form.foodBeverageTax),
      restaurantTax: parseAmount(form.restaurantTax),
      softDrinkTax: parseAmount(form.softDrinkTax),
    };

    const res = await fetch("/api/sales-tax/records", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
    });

    if (res.ok) {
      const saved: SalesTaxRecord = await res.json();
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
        : "Failed to save sales tax record."
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch("/api/sales-tax/records", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      commitRecords(displayRecords.filter((r) => r.id !== id));
      invalidateDeadlinePageCache();
    }
  }

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <LockedClientNameField name={form.clientName} />
      <div className="space-y-2">
        <Label>Sales Tax Scheduled</Label>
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
            {SALES_TAX_SCHEDULE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="st-dueDate">Due Date</Label>
        <Input
          id="st-dueDate"
          type="date"
          value={form.dueDate}
          onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="st-st1">ST1</Label>
        <Input
          id="st-st1"
          type="number"
          step="0.01"
          min="0"
          value={form.st1}
          onChange={(e) => setForm({ ...form, st1: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="st-villageTax">Village Tax</Label>
        <Input
          id="st-villageTax"
          type="number"
          step="0.01"
          min="0"
          value={form.villageTax}
          onChange={(e) => setForm({ ...form, villageTax: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="st-foodBeverageTax">Food &amp; Beverage Tax</Label>
        <Input
          id="st-foodBeverageTax"
          type="number"
          step="0.01"
          min="0"
          value={form.foodBeverageTax}
          onChange={(e) => setForm({ ...form, foodBeverageTax: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="st-restaurantTax">Restaurant Tax</Label>
        <Input
          id="st-restaurantTax"
          type="number"
          step="0.01"
          min="0"
          value={form.restaurantTax}
          onChange={(e) => setForm({ ...form, restaurantTax: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="st-softDrinkTax">Soft Drink Tax</Label>
        <Input
          id="st-softDrinkTax"
          type="number"
          step="0.01"
          min="0"
          value={form.softDrinkTax}
          onChange={(e) => setForm({ ...form, softDrinkTax: e.target.value })}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-medium">Sales Tax Records</h2>
          <p className="text-muted-foreground">
            Track sales tax schedules and amounts for {clientName}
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
          <WorkflowYearSelect value={year} onChange={setYear} />
        </div>
      </div>

      {showForm && !editing && (
        <Card>
          <CardHeader>
            <CardTitle>New Sales Tax Record</CardTitle>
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
            <DialogTitle>Edit Sales Tax Record</DialogTitle>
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
            title="Sales Tax Records"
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
                  Client Name
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Sales Tax Scheduled
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Due Date
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">ST1</TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Village Tax
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Food &amp; Beverage Tax
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Restaurant Tax
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Soft Drink Tax
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && displayRecords.length === 0 ? (
                <InlineTableLoader
                  colSpan={9 + custom.fields.length}
                  message="Loading sales tax records..."
                />
              ) : (
                filteredRecords.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className={`whitespace-nowrap ${tableNameClassName}`}>
                    {record.clientName}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {salesTaxScheduleLabel(record.schedule)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(record.dueDate)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <MoneyCell value={record.st1} tone="teal" />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <MoneyCell value={record.villageTax} tone="violet" />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <MoneyCell value={record.foodBeverageTax} tone="amber" />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <MoneyCell value={record.restaurantTax} tone="orange" />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <MoneyCell value={record.softDrinkTax} tone="rose" />
                  </TableCell>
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
                    colSpan={9 + custom.fields.length}
                    className="text-center text-muted-foreground"
                  >
                    {displayRecords.length === 0
                      ? 'No sales tax records yet. Click "Add Record" to create one.'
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
