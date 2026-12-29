"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  BudgetBillingFrequency,
  BudgetSubscriptionStatus,
} from "@prisma/client";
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
  BUDGET_BILLING_FREQUENCY_OPTIONS,
  BUDGET_SUBSCRIPTION_STATUS_OPTIONS,
  budgetBillingFrequencyLabel,
  budgetSubscriptionStatusLabel,
} from "@/lib/budget-subscription";
import { formatMoneyValue } from "@/lib/money-display";
import { formatDate } from "@/lib/utils";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import { isPageCacheFresh, writePageCache } from "@/lib/page-cache";

type BudgetRecord = {
  id: string;
  category: string;
  softwareName: string;
  billingFrequency: BudgetBillingFrequency;
  monthlyCost: number;
  renewalDate: string | null;
  status: BudgetSubscriptionStatus;
};

const emptyForm: {
  category: string;
  softwareName: string;
  billingFrequency: BudgetBillingFrequency;
  monthlyCost: string;
  renewalDate: string;
  status: BudgetSubscriptionStatus;
} = {
  category: "",
  softwareName: "",
  billingFrequency: BudgetBillingFrequency.MONTHLY,
  monthlyCost: "",
  renewalDate: "",
  status: BudgetSubscriptionStatus.ACTIVE,
};

type BudgetTableConfig = {
  cacheKey: string;
  apiUrl: string;
  heading: string;
  headingTag: "h1" | "h2";
  subtitle: string;
  tableTitle: string;
  dialogAdd: string;
  dialogEdit: string;
  loadingMessage: string;
  emptyMessage: string;
  saveError: string;
  fieldPrefix: string;
  customModule: string;
};

const SUBSCRIPTION_CONFIG: BudgetTableConfig = {
  cacheKey: "business-essentials:budget-subscription",
  apiUrl: "/api/business-essentials/budget-subscription",
  heading: "Budget Subscription",
  headingTag: "h1",
  subtitle:
    "Track software subscriptions, billing frequency, monthly cost, and renewal dates.",
  tableTitle: "Budget Subscription",
  dialogAdd: "Add Budget Subscription",
  dialogEdit: "Edit Budget Subscription",
  loadingMessage: "Loading budget subscriptions...",
  emptyMessage: 'No budget subscriptions yet. Click "Add Record" to create one.',
  saveError: "Failed to save budget subscription.",
  fieldPrefix: "bs",
  customModule: "budget-subscription",
};

const MARKETING_CONFIG: BudgetTableConfig = {
  cacheKey: "business-essentials:marketing-budget",
  apiUrl: "/api/business-essentials/marketing-budget",
  heading: "Marketing Budget",
  headingTag: "h2",
  subtitle:
    "Track marketing spend, billing frequency, monthly cost, and renewal dates.",
  tableTitle: "Marketing Budget",
  dialogAdd: "Add Marketing Budget",
  dialogEdit: "Edit Marketing Budget",
  loadingMessage: "Loading marketing budget...",
  emptyMessage: 'No marketing budget records yet. Click "Add Record" to create one.',
  saveError: "Failed to save marketing budget.",
  fieldPrefix: "mb",
  customModule: "marketing-budget",
};

function parseAmount(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function BudgetRecordsPanel({ config }: { config: BudgetTableConfig }) {
  const confirm = useConfirm();
  const cachedRecords = usePageCacheSnapshot<BudgetRecord[]>(config.cacheKey);
  const [records, setRecords] = useState<BudgetRecord[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<BudgetRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [loading, setLoading] = useState(false);
  const custom = useCustomTableFields({ module: config.customModule });
  const customForm = useCustomFieldForm(custom);

  const displayRecords = records ?? cachedRecords ?? [];
  const HeadingTag = config.headingTag;

  function commitRecords(next: BudgetRecord[]) {
    writePageCache(config.cacheKey, next);
    setRecords(next);
  }

  async function load() {
    if (!isPageCacheFresh(config.cacheKey)) setLoading(true);
    try {
      const res = await fetch(config.apiUrl, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as BudgetRecord[];
      commitRecords(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.apiUrl, config.cacheKey]);

  function resetForm() {
    setForm(emptyForm);
    setShowForm(false);
    setEditing(null);
    setError("");
    customForm.clear();
  }

  function openEdit(record: BudgetRecord) {
    setEditing(record);
    setForm({
      category: record.category,
      softwareName: record.softwareName,
      billingFrequency: record.billingFrequency,
      monthlyCost: String(record.monthlyCost),
      renewalDate: record.renewalDate ? record.renewalDate.slice(0, 10) : "",
      status: record.status,
    });
    setError("");
    setShowForm(true);
    customForm.load(record.id);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      category: form.category.trim(),
      softwareName: form.softwareName.trim(),
      billingFrequency: form.billingFrequency,
      monthlyCost: parseAmount(form.monthlyCost),
      renewalDate: form.renewalDate || null,
      status: form.status,
    };

    if (!payload.category || !payload.softwareName) {
      setError("Category and Software/Subscription are required.");
      return;
    }

    const res = await fetch(config.apiUrl, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
    });

    if (res.ok) {
      const saved = await res.json().catch(() => null);
      if (editing) await customForm.save(editing.id);
      else if (saved?.id) await custom.applyPendingValues(saved.id);
      resetForm();
      void load();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(
      typeof data.error === "string" ? data.error : config.saveError
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch(config.apiUrl, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) void load();
  }

  const filteredRecords = useMemo(() => {
    const rows = displayRecords.filter((record) =>
      matchesTableSearch(search, [
        record.category,
        record.softwareName,
        budgetBillingFrequencyLabel(record.billingFrequency),
        formatMoneyValue(record.monthlyCost),
        formatDate(record.renewalDate),
        budgetSubscriptionStatusLabel(record.status),
        ...custom.searchValues(record.id),
      ])
    );
    return sortRowsByOrder(rows, tableOrder, (record) => rowTime(record.renewalDate));
  }, [displayRecords, search, custom, tableOrder]);

  const pdfColumns = [
    { header: "Category", cell: (r: BudgetRecord) => r.category },
    {
      header: "Software/Subscription",
      cell: (r: BudgetRecord) => r.softwareName,
    },
    {
      header: "Billing Frequency",
      cell: (r: BudgetRecord) => budgetBillingFrequencyLabel(r.billingFrequency),
    },
    {
      header: "Monthly Cost",
      cell: (r: BudgetRecord) => formatMoneyValue(r.monthlyCost),
    },
    {
      header: "Renewal Date",
      cell: (r: BudgetRecord) => formatDate(r.renewalDate),
    },
    {
      header: "Status",
      cell: (r: BudgetRecord) => budgetSubscriptionStatusLabel(r.status),
    },
    ...customFieldPdfColumns(custom),
  ];

  const prefix = config.fieldPrefix;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <HeadingTag className="page-title">{config.heading}</HeadingTag>
          <p className="page-subtitle">{config.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            onClick={() => {
              setEditing(null);
              setForm(emptyForm);
              setError("");
              setShowForm(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Record
          </Button>
        </div>
      </div>

      <Dialog
        open={showForm}
        onOpenChange={(open) => {
          if (!open) resetForm();
          else setShowForm(true);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? config.dialogEdit : config.dialogAdd}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-category`}>Category</Label>
                <Input
                  id={`${prefix}-category`}
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="e.g. CRM"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-software`}>Software/Subscription</Label>
                <Input
                  id={`${prefix}-software`}
                  value={form.softwareName}
                  onChange={(e) =>
                    setForm({ ...form, softwareName: e.target.value })
                  }
                  placeholder="e.g. Salesforce"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Billing Frequency</Label>
                <Select
                  value={form.billingFrequency}
                  onValueChange={(v) =>
                    setForm({
                      ...form,
                      billingFrequency: v as BudgetBillingFrequency,
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BUDGET_BILLING_FREQUENCY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-cost`}>Monthly Cost</Label>
                <Input
                  id={`${prefix}-cost`}
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.monthlyCost}
                  onChange={(e) =>
                    setForm({ ...form, monthlyCost: e.target.value })
                  }
                  placeholder="0.00"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`${prefix}-renewal`}>Renewal Date</Label>
                <Input
                  id={`${prefix}-renewal`}
                  type="date"
                  value={form.renewalDate}
                  onChange={(e) =>
                    setForm({ ...form, renewalDate: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) =>
                    setForm({ ...form, status: v as BudgetSubscriptionStatus })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BUDGET_SUBSCRIPTION_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {editing ? (
              <CustomFieldEditFields
                custom={custom}
                values={customForm.values}
                onChange={customForm.setField}
              />
            ) : (
              <AddCustomFieldButton custom={custom} />
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
              <Button type="submit">{editing ? "Save Changes" : "Create"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={config.tableTitle}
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
                  Category
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Software/Subscription
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Billing Frequency
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Monthly Cost
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Renewal Date
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Status
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && displayRecords.length === 0 ? (
                <InlineTableLoader
                  colSpan={7 + custom.fields.length}
                  message={config.loadingMessage}
                />
              ) : (
                filteredRecords.map((record, index) => (
                  <TableRow
                    key={record.id}
                    className={index % 2 === 1 ? "bg-slate-50/80" : undefined}
                  >
                    <TableCell className="whitespace-nowrap font-medium">
                      {record.category}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {record.softwareName}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {budgetBillingFrequencyLabel(record.billingFrequency)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <MoneyCell value={record.monthlyCost} tone="emerald" />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(record.renewalDate)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <StatusCell
                        value={budgetSubscriptionStatusLabel(record.status)}
                      />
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
              {!(loading && displayRecords.length === 0) &&
                filteredRecords.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={7 + custom.fields.length}
                      className="text-center text-muted-foreground"
                    >
                      {displayRecords.length === 0
                        ? config.emptyMessage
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

export function BudgetSubscriptionTable() {
  return (
    <div className="space-y-10">
      <BudgetRecordsPanel config={SUBSCRIPTION_CONFIG} />
      <BudgetRecordsPanel config={MARKETING_CONFIG} />
    </div>
  );
}
