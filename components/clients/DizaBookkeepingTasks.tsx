"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { DizaBookkeepingStatus } from "@prisma/client";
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
import { StatusCell } from "@/components/ui/status-cell";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import {
  defaultDizaBookkeepingMonth,
  defaultDizaBookkeepingYear,
  DIZA_BOOKKEEPING_MONTHS,
  DIZA_BOOKKEEPING_YEARS,
  dizaBookkeepingCacheKey,
  dizaBookkeepingMonthLabel,
  type DizaBookkeepingMonth,
  type DizaBookkeepingYear,
} from "@/lib/diza-bookkeeping";
import { canEditClientData } from "@/lib/permissions";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { formatStatusLabel } from "@/lib/table-status";

type DizaBookkeepingTask = {
  id: string;
  serialNumber: number;
  taskName: string;
  taskDescription: string;
  actionOwner: string;
  informationDependency: string;
  informationProvider: string | null;
  dueDate: string;
  status: DizaBookkeepingStatus;
};

const API_URL = "/api/clients/diza/bookkeeping";

const STATUS_OPTIONS: { value: DizaBookkeepingStatus; label: string }[] = [
  { value: DizaBookkeepingStatus.PENDING, label: "Pending" },
  { value: DizaBookkeepingStatus.IN_PROGRESS, label: "In Progress" },
  { value: DizaBookkeepingStatus.COMPLETED, label: "Completed" },
];

const emptyForm = {
  serialNumber: "",
  taskName: "",
  taskDescription: "",
  actionOwner: "",
  informationDependency: "",
  informationProvider: "",
  dueDate: "",
};

const OWNER_TEXT_COLORS = [
  "text-blue-600",
  "text-violet-600",
  "text-emerald-600",
  "text-orange-600",
  "text-rose-600",
  "text-teal-600",
] as const;

function actionOwnerClassName(owner: string) {
  const normalized = owner.trim().toLowerCase();
  let hash = 0;
  for (let index = 0; index < normalized.length; index += 1) {
    hash =
      (hash + normalized.charCodeAt(index) * (index + 1)) %
      OWNER_TEXT_COLORS.length;
  }
  return OWNER_TEXT_COLORS[hash] ?? "text-blue-600";
}

function dizaDueDay(value: string) {
  const text = value.trim().toLowerCase();
  if (!text) return null;
  if (text.includes("end of month") || text.includes("month end")) return 31;
  const match = text.match(/(\d{1,2})/);
  if (!match) return null;
  const day = Number(match[1]);
  if (day < 1 || day > 31) return null;
  return day;
}

function statusLabel(status: DizaBookkeepingStatus) {
  return (
    STATUS_OPTIONS.find((option) => option.value === status)?.label ??
    formatStatusLabel(status)
  );
}

export function DizaBookkeepingTasks() {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const canEdit =
    !!session?.user?.role && canEditClientData(session.user.role);

  const [year, setYear] = useState<DizaBookkeepingYear>(defaultDizaBookkeepingYear);
  const [month, setMonth] = useState<DizaBookkeepingMonth>(defaultDizaBookkeepingMonth);

  const {
    data: tasks = [],
    loading,
    refresh,
  } = useCachedFetch<DizaBookkeepingTask[]>({
    cacheKey: dizaBookkeepingCacheKey(year, month),
    url: `${API_URL}?year=${year}&month=${month}`,
  });

  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [editing, setEditing] = useState<DizaBookkeepingTask | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const custom = useCustomTableFields({ module: "diza-bookkeeping" });
  const customForm = useCustomFieldForm(custom);

  useEffect(() => {
    setSearch("");
  }, [year, month]);

  function resetForm() {
    setEditing(null);
    setShowForm(false);
    setForm(emptyForm);
    setError("");
    customForm.clear();
  }

  function openEdit(task: DizaBookkeepingTask) {
    setEditing(task);
    setForm({
      serialNumber: String(task.serialNumber),
      taskName: task.taskName,
      taskDescription: task.taskDescription,
      actionOwner: task.actionOwner,
      informationDependency: task.informationDependency,
      informationProvider: task.informationProvider ?? "",
      dueDate: task.dueDate,
    });
    setError("");
    setShowForm(true);
    customForm.load(task.id);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");

    const serialNumber = Number(form.serialNumber);
    if (!Number.isInteger(serialNumber) || serialNumber < 1) {
      setError("S.No must be a positive whole number.");
      return;
    }

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      serialNumber,
      taskName: form.taskName.trim(),
      taskDescription: form.taskDescription.trim(),
      actionOwner: form.actionOwner.trim(),
      informationDependency: form.informationDependency.trim(),
      informationProvider: form.informationProvider.trim() || null,
      dueDate: form.dueDate.trim(),
    };

    const response = await fetch(API_URL, {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
    });

    if (response.ok) {
      if (editing) await customForm.save(editing.id);
      else {
        const saved = await response.json().catch(() => null);
        if (saved?.id) await custom.applyPendingValues(saved.id);
      }
      resetForm();
      void refresh();
      return;
    }

    const data = await response.json().catch(() => ({}));
    setError(
      typeof data.error === "string"
        ? data.error
        : "Failed to save the Diza bookkeeping task.",
    );
  }

  async function updateStatus(task: DizaBookkeepingTask, status: DizaBookkeepingStatus) {
    if (task.status === status) return;

    const ok = await confirm({
      action: "update",
      title: "Update status?",
      description: `Set "${task.taskName}" to ${statusLabel(status)} for ${dizaBookkeepingMonthLabel(month)} ${year}?`,
    });
    if (!ok) return;

    setUpdatingStatusId(task.id);
    const response = await fetch(API_URL, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status, year, month }),
    });
    setUpdatingStatusId(null);

    if (response.ok) void refresh();
  }

  async function handleDelete(task: DizaBookkeepingTask) {
    const ok = await confirm({
      action: "delete",
      title: "Delete Diza bookkeeping task?",
      description: `This will permanently delete "${task.taskName}" from all months.`,
    });
    if (!ok) return;

    const response = await fetch(API_URL, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id }),
    });
    if (response.ok) void refresh();
  }

  const filteredTasks = useMemo(() => {
    const rows = tasks.filter((task) =>
      matchesTableSearch(search, [
        String(task.serialNumber),
        task.taskName,
        task.taskDescription,
        task.actionOwner,
        task.informationDependency,
        task.informationProvider ?? "",
        task.dueDate,
        statusLabel(task.status ?? DizaBookkeepingStatus.PENDING),
        task.status,
        ...custom.searchValues(task.id),
      ]),
    );
    const byDueDate = [...rows].sort((a, b) => {
      const aDay = dizaDueDay(a.dueDate);
      const bDay = dizaDueDay(b.dueDate);
      if (aDay == null && bDay == null) return a.serialNumber - b.serialNumber;
      if (aDay == null) return 1;
      if (bDay == null) return -1;
      if (aDay !== bDay) return aDay - bDay;
      return a.serialNumber - b.serialNumber;
    });
    return sortRowsByOrder(byDueDate, tableOrder, (task) => dizaDueDay(task.dueDate));
  }, [tasks, search, custom, tableOrder]);

  const pdfColumns = [
    {
      header: "S.No",
      cell: (task: DizaBookkeepingTask) => String(task.serialNumber),
    },
    { header: "Task Name", cell: (task: DizaBookkeepingTask) => task.taskName },
    {
      header: "Task Description",
      cell: (task: DizaBookkeepingTask) => task.taskDescription,
    },
    {
      header: "Action Owner",
      cell: (task: DizaBookkeepingTask) => task.actionOwner,
    },
    {
      header: "Information Dependency",
      cell: (task: DizaBookkeepingTask) => task.informationDependency,
    },
    {
      header: "Information Provider",
      cell: (task: DizaBookkeepingTask) => task.informationProvider ?? "—",
    },
    { header: "Due Date", cell: (task: DizaBookkeepingTask) => task.dueDate },
    {
      header: "Status",
      cell: (task: DizaBookkeepingTask) =>
        statusLabel(task.status ?? DizaBookkeepingStatus.PENDING),
    },
    ...customFieldPdfColumns(custom),
  ];

  const colSpan = (canEdit ? 9 : 8) + custom.fields.length;
  const periodLabel = `${dizaBookkeepingMonthLabel(month)} ${year}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="page-title">Diza Bookkeeping</h1>
          <p className="page-subtitle">
            Monthly Bookkeeping Activity Tracker — {periodLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-500">Year</Label>
            <Select
              value={String(year)}
              onValueChange={(value) => setYear(Number(value) as DizaBookkeepingYear)}
            >
              <SelectTrigger className="h-10 w-[120px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DIZA_BOOKKEEPING_YEARS.map((option) => (
                  <SelectItem key={option} value={String(option)}>
                    {option}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-500">Month</Label>
            <Select
              value={String(month)}
              onValueChange={(value) => setMonth(Number(value) as DizaBookkeepingMonth)}
            >
              <SelectTrigger className="h-10 w-[160px] bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {DIZA_BOOKKEEPING_MONTHS.map((option) => (
                  <SelectItem key={option.value} value={String(option.value)}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {canEdit && (
            <Button
              className="h-10"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Record
            </Button>
          )}
        </div>
      </div>

      <Dialog open={showForm} onOpenChange={(open) => !open && resetForm()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Bookkeeping Task" : "Add Bookkeeping Task"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="diza-serial">S.No</Label>
              <Input
                id="diza-serial"
                type="number"
                min="1"
                step="1"
                value={form.serialNumber}
                onChange={(event) =>
                  setForm({ ...form, serialNumber: event.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="diza-owner">Action Owner</Label>
              <Input
                id="diza-owner"
                value={form.actionOwner}
                onChange={(event) =>
                  setForm({ ...form, actionOwner: event.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="diza-task-name">Task Name</Label>
              <Input
                id="diza-task-name"
                value={form.taskName}
                onChange={(event) =>
                  setForm({ ...form, taskName: event.target.value })
                }
                required
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="diza-description">Task Description</Label>
              <Textarea
                id="diza-description"
                value={form.taskDescription}
                onChange={(event) =>
                  setForm({ ...form, taskDescription: event.target.value })
                }
                rows={3}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="diza-dependency">Information Dependency</Label>
              <Textarea
                id="diza-dependency"
                value={form.informationDependency}
                onChange={(event) =>
                  setForm({
                    ...form,
                    informationDependency: event.target.value,
                  })
                }
                rows={3}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="diza-provider">Information Provider</Label>
              <Textarea
                id="diza-provider"
                value={form.informationProvider}
                onChange={(event) =>
                  setForm({
                    ...form,
                    informationProvider: event.target.value,
                  })
                }
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="diza-due-date">Due Date</Label>
              <Input
                id="diza-due-date"
                value={form.dueDate}
                onChange={(event) =>
                  setForm({ ...form, dueDate: event.target.value })
                }
                placeholder="e.g. 12th or 8th-9th"
                required
              />
            </div>
            {error && (
              <p className="text-sm text-red-600 sm:col-span-2">{error}</p>
            )}
            {editing && (
              <div className="sm:col-span-2">
                <CustomFieldEditFields
                  custom={custom}
                  values={customForm.values}
                  onChange={customForm.setField}
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <AddCustomFieldButton custom={custom} />
            </div>
            <div className="flex justify-end gap-2 sm:col-span-2">
              <Button type="button" variant="outline" onClick={resetForm}>
                Cancel
              </Button>
              <Button type="submit">
                {editing ? "Save Changes" : "Create"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`Diza Bookkeeping — ${periodLabel}`}
            pdfColumns={pdfColumns}
            pdfRows={filteredTasks}
            searchValue={search}
            onSearchChange={setSearch}
            extra={
              <TableOrderSelect
                value={tableOrder}
                onChange={setTableOrder}
                className="w-[168px] whitespace-nowrap"
              />
            }
          />
          <Table className="min-w-[1600px]">
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="w-16 whitespace-nowrap text-white">
                  S.No
                </TableHead>
                <TableHead className="min-w-[220px] text-white">
                  Task Name
                </TableHead>
                <TableHead className="min-w-[340px] text-white">
                  Task Description
                </TableHead>
                <TableHead className="min-w-[130px] whitespace-nowrap text-white">
                  Action Owner
                </TableHead>
                <TableHead className="min-w-[220px] text-white">
                  Information Dependency
                </TableHead>
                <TableHead className="min-w-[230px] text-white">
                  Information Provider
                </TableHead>
                <TableHead className="min-w-[100px] whitespace-nowrap text-white">
                  Due Date
                </TableHead>
                <TableHead className="min-w-[140px] whitespace-nowrap text-white">
                  Status
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                {canEdit && (
                  <TableHead className="w-24 text-white">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <InlineTableLoader
                  colSpan={colSpan}
                  message={`Loading ${periodLabel} tasks...`}
                />
              ) : (
                filteredTasks.map((task, index) => {
                  const status = task.status ?? DizaBookkeepingStatus.PENDING;
                  return (
                    <TableRow
                      key={task.id}
                      className={index % 2 === 1 ? "bg-slate-50/80" : undefined}
                    >
                      <TableCell className="text-center font-semibold text-slate-500">
                        {task.serialNumber}
                      </TableCell>
                      <TableCell className="font-medium">{task.taskName}</TableCell>
                      <TableCell className="whitespace-normal leading-relaxed">
                        {task.taskDescription}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span
                          className={`font-semibold ${actionOwnerClassName(task.actionOwner)}`}
                        >
                          {task.actionOwner}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-pre-line">
                        {task.informationDependency}
                      </TableCell>
                      <TableCell className="whitespace-pre-line">
                        {task.informationProvider || "—"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-semibold text-amber-700">
                        {task.dueDate}
                      </TableCell>
                      <TableCell>
                        <Select
                          value={status}
                          disabled={updatingStatusId === task.id}
                          onValueChange={(value) =>
                            updateStatus(task, value as DizaBookkeepingStatus)
                          }
                        >
                          <SelectTrigger className="h-9 w-[140px] border-0 bg-transparent px-0 shadow-none focus:ring-0">
                            <SelectValue>
                              <StatusCell value={statusLabel(status)} />
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map((option) => (
                              <SelectItem key={option.value} value={option.value}>
                                <StatusCell value={option.label} />
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <CustomFieldCells custom={custom} recordId={task.id} />
                      {canEdit && (
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openEdit(task)}
                              aria-label={`Edit ${task.taskName}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="text-red-600"
                              onClick={() => handleDelete(task)}
                              aria-label={`Delete ${task.taskName}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })
              )}
              {!loading && filteredTasks.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={colSpan}
                    className="text-center text-muted-foreground"
                  >
                    {tasks.length === 0
                      ? 'No Diza bookkeeping tasks yet. Click "Add Record" to create one.'
                      : "No tasks match your search."}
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
