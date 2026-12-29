"use client";

import { FormEvent, useMemo, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useSession } from "next-auth/react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import type { PdfTableColumn } from "@/lib/export-table-pdf";
import { tableStatusClassName } from "@/lib/table-status";
import {
  PTO_ENTRY_EMPTY,
  displayApprovedBy,
  displayStaffName,
  remainingHoursClassName,
  type PtoEntry,
  type PtoStaffBlock,
} from "@/lib/pto-sheet";
import { canEditPtoSheet } from "@/lib/permissions";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { cn } from "@/lib/utils";

type PtoStaffBlockCardProps<T> = {
  block: PtoStaffBlock;
  onRefresh: () => Promise<void>;
  search: string;
  tableOrder: TableOrder;
  onTableOrderChange: (order: TableOrder) => void;
  onSearchChange: (value: string) => void;
  toolbarTitle: string;
  pdfColumns: PdfTableColumn<T>[];
  pdfRows: T[];
  pdfLandscape?: boolean;
};

function displayCell(value: string | null | undefined) {
  if (!value?.trim()) return "—";
  return value;
}

function entryMatchesSearch(entry: PtoEntry, search: string) {
  if (!search.trim()) return true;
  const q = search.toLowerCase();
  return [entry.ptoDate, entry.hours, entry.approvedBy, entry.reason, displayApprovedBy(entry.approvedBy)]
    .some((value) => value.toLowerCase().includes(q));
}

export function PtoStaffBlockCard<T>({
  block,
  onRefresh,
  search,
  tableOrder,
  onTableOrderChange,
  onSearchChange,
  toolbarTitle,
  pdfColumns,
  pdfRows,
  pdfLandscape,
}: PtoStaffBlockCardProps<T>) {
  const confirm = useConfirm();
  const { data: session } = useSession();
  const canEdit = !!session?.user && canEditPtoSheet(session.user.role);
  const [editingEntry, setEditingEntry] = useState<PtoEntry | null>(null);
  const [entryForm, setEntryForm] = useState(PTO_ENTRY_EMPTY);

  const filteredEntries = useMemo(
    () =>
      sortRowsByOrder(
        block.entries.filter((entry) => entryMatchesSearch(entry, search)),
        tableOrder,
        (entry) => rowTime(entry.ptoDate),
      ),
    [block.entries, search, tableOrder],
  );

  async function saveEntry(e: FormEvent) {
    e.preventDefault();
    if (!editingEntry) return;

    const ok = await confirm({ action: "update" });
    if (!ok) return;

    const res = await fetch("/api/pto-sheet/entry", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editingEntry.id, ...entryForm }),
    });

    if (res.ok) {
      setEditingEntry(null);
      setEntryForm(PTO_ENTRY_EMPTY);
      await onRefresh();
    }
  }

  async function deleteEntry(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;
    const res = await fetch("/api/pto-sheet/entry", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await onRefresh();
  }

  function openEditEntry(entry: PtoEntry) {
    setEditingEntry(entry);
    setEntryForm({
      ptoDate: entry.ptoDate,
      hours: entry.hours,
      approvedBy: entry.approvedBy,
      reason: entry.reason,
    });
  }

  return (
    <Card className="overflow-hidden border-slate-200 shadow-sm">
      <CardHeader className="border-b bg-slate-50 py-4">
        <div>
          <CardTitle className="text-lg text-slate-900">
            {displayStaffName(block.staffName)}
          </CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Effective Date:{" "}
            <span className="font-medium text-slate-700">{displayCell(block.effectiveDate)}</span>
            {block.employeeEmail ? (
              <>
                {" "}
                · <span className="font-medium text-slate-700">{block.employeeEmail}</span>
              </>
            ) : null}
          </p>
        </div>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        <TableToolbar
          title={toolbarTitle}
          pdfColumns={pdfColumns}
          pdfRows={pdfRows}
          pdfLandscape={pdfLandscape}
          searchValue={search}
          onSearchChange={onSearchChange}
          extra={<TableOrderSelect value={tableOrder} onChange={onTableOrderChange} />}
        />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap text-white">Date</TableHead>
                <TableHead className="whitespace-nowrap text-white">Hours</TableHead>
                <TableHead className="whitespace-nowrap text-white">Approved by</TableHead>
                <TableHead className="min-w-[180px] text-white">Reason</TableHead>
                {canEdit && <TableHead className="text-white">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredEntries.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell className="whitespace-nowrap">{displayCell(entry.ptoDate)}</TableCell>
                  <TableCell>{displayCell(entry.hours)}</TableCell>
                  <TableCell>
                    <span className={cn(tableStatusClassName(entry.approvedBy))}>
                      {displayApprovedBy(entry.approvedBy) || "—"}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-[320px] whitespace-normal">
                    {displayCell(entry.reason)}
                  </TableCell>
                  {canEdit && (
                    <TableCell>
                      <div className="flex gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => openEditEntry(entry)}
                          aria-label="Edit entry"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-red-600"
                          onClick={() => void deleteEntry(entry.id)}
                          aria-label="Delete entry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {filteredEntries.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={canEdit ? 5 : 4}
                    className="text-center text-muted-foreground"
                  >
                    {block.entries.length === 0
                      ? "No PTO entries yet."
                      : "No entries match your search."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="mt-4 grid gap-3 rounded-lg border bg-slate-50 px-4 py-3 sm:grid-cols-3">
          <div className="rounded-md border bg-white px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Total Hours Max
            </p>
            <p className="text-lg font-semibold text-slate-900">{displayCell(block.totalHoursMax)}</p>
          </div>
          <div className="rounded-md border bg-white px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Total Applied
            </p>
            <p className="text-lg font-semibold text-slate-900">{displayCell(block.totalApplied)}</p>
          </div>
          <div className="rounded-md border bg-white px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Remaining
            </p>
            <p className={remainingHoursClassName(block.remaining)}>{displayCell(block.remaining)}</p>
          </div>
        </div>
      </CardContent>

      <Dialog
        open={!!editingEntry}
        onOpenChange={(open) => {
          if (!open) {
            setEditingEntry(null);
            setEntryForm(PTO_ENTRY_EMPTY);
          }
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit PTO Entry — {block.staffName}</DialogTitle>
          </DialogHeader>
          <form onSubmit={saveEntry} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor={`edit-date-${block.id}`}>Date</Label>
                <Input
                  id={`edit-date-${block.id}`}
                  value={entryForm.ptoDate}
                  onChange={(e) => setEntryForm({ ...entryForm, ptoDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor={`edit-hours-${block.id}`}>Hours</Label>
                <Input
                  id={`edit-hours-${block.id}`}
                  value={entryForm.hours}
                  onChange={(e) => setEntryForm({ ...entryForm, hours: e.target.value })}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor={`edit-reason-${block.id}`}>Reason</Label>
                <Textarea
                  id={`edit-reason-${block.id}`}
                  value={entryForm.reason}
                  onChange={(e) => setEntryForm({ ...entryForm, reason: e.target.value })}
                  rows={2}
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit">Update</Button>
              <Button type="button" variant="outline" onClick={() => setEditingEntry(null)}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
