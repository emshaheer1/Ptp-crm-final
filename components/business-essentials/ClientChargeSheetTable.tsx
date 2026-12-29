"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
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
import {
  CLIENT_CHARGE_SHEET_EMPTY_FORM,
  type ClientChargeSheetRecord,
} from "@/lib/client-charge-sheet";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import { isPageCacheFresh, writePageCache } from "@/lib/page-cache";

const CACHE_KEY = "business-essentials:client-charge-sheet";

function displayCell(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

export function ClientChargeSheetTable() {
  const confirm = useConfirm();
  const cachedRecords = usePageCacheSnapshot<ClientChargeSheetRecord[]>(CACHE_KEY);
  const [records, setRecords] = useState<ClientChargeSheetRecord[] | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<ClientChargeSheetRecord | null>(null);
  const [form, setForm] = useState(CLIENT_CHARGE_SHEET_EMPTY_FORM);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [loading, setLoading] = useState(false);
  const custom = useCustomTableFields({ module: "client-charge-sheet" });
  const customForm = useCustomFieldForm(custom);

  const displayRecords = records ?? cachedRecords ?? [];

  function commitRecords(next: ClientChargeSheetRecord[]) {
    writePageCache(CACHE_KEY, next);
    setRecords(next);
  }

  async function load() {
    setLoading(true);
    const res = await fetch("/api/business-essentials/client-charge-sheet", {
      cache: "no-store",
    });
    if (res.ok) {
      commitRecords(await res.json());
    }
    setLoading(false);
  }

  useEffect(() => {
    if (!cachedRecords || !isPageCacheFresh(CACHE_KEY)) {
      void load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetForm() {
    setForm(CLIENT_CHARGE_SHEET_EMPTY_FORM);
    setShowForm(false);
    setEditing(null);
    setError("");
    customForm.clear();
  }

  function openEdit(record: ClientChargeSheetRecord) {
    setError("");
    setEditing(record);
    setForm({
      service: record.service,
      description: record.description,
      frequency: record.frequency,
      startingFee: record.startingFee,
    });
    customForm.load(record.id);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");

    if (!form.service.trim()) {
      setError("Service is required.");
      return;
    }

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      service: form.service.trim(),
      description: form.description.trim(),
      frequency: form.frequency.trim(),
      startingFee: form.startingFee.trim(),
    };

    const res = await fetch("/api/business-essentials/client-charge-sheet", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify(editing ? { id: editing.id, ...payload } : payload),
    });

    if (res.ok) {
      const saved: ClientChargeSheetRecord = await res.json();
      if (editing) {
        await customForm.save(saved.id);
        commitRecords(displayRecords.map((r) => (r.id === saved.id ? saved : r)));
      } else {
        await custom.applyPendingValues(saved.id);
        commitRecords([...displayRecords, saved]);
      }
      resetForm();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(
      typeof data.error === "string"
        ? data.error
        : "Failed to save charge sheet record.",
    );
  }

  async function handleDelete(id: string) {
    const ok = await confirm({ action: "delete" });
    if (!ok) return;

    const res = await fetch("/api/business-essentials/client-charge-sheet", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) {
      commitRecords(displayRecords.filter((r) => r.id !== id));
    }
  }

  const filteredRecords = useMemo(() => {
    const rows = displayRecords.filter((record) =>
      matchesTableSearch(search, [
        record.service,
        record.description,
        record.frequency,
        record.startingFee,
        ...custom.searchValues(record.id),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (record) => record.sortOrder);
  }, [displayRecords, search, custom, tableOrder]);

  const pdfColumns = [
    { header: "Service", cell: (r: ClientChargeSheetRecord) => r.service },
    { header: "Description", cell: (r: ClientChargeSheetRecord) => r.description },
    { header: "Frequency", cell: (r: ClientChargeSheetRecord) => r.frequency },
    {
      header: "Starting Fee (USD)",
      cell: (r: ClientChargeSheetRecord) => r.startingFee,
    },
    ...customFieldPdfColumns(custom),
  ];

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="ccs-service">Service</Label>
        <Input
          id="ccs-service"
          required
          value={form.service}
          onChange={(e) => setForm({ ...form, service: e.target.value })}
          placeholder="e.g. Business Registration"
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="ccs-description">Description</Label>
        <Textarea
          id="ccs-description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={2}
          placeholder="Brief description of the service"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ccs-frequency">Frequency</Label>
        <Input
          id="ccs-frequency"
          value={form.frequency}
          onChange={(e) => setForm({ ...form, frequency: e.target.value })}
          placeholder="e.g. One-Time, Annual, Quarterly"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="ccs-startingFee">Starting Fee (USD)</Label>
        <Input
          id="ccs-startingFee"
          value={form.startingFee}
          onChange={(e) => setForm({ ...form, startingFee: e.target.value })}
          placeholder="e.g. $150 - $500 + State Fees"
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Client Charge Sheet</h1>
          <p className="page-subtitle">
            Standard service pricing for accounting and business services
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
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
            <CardTitle>New Charge Sheet Record</CardTitle>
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
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Charge Sheet Record</DialogTitle>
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
            title="Client Charge Sheet"
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            searchValue={search}
            onSearchChange={setSearch}
            className="max-w-none"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="min-w-[180px] text-white">Service</TableHead>
                <TableHead className="min-w-[240px] text-white">Description</TableHead>
                <TableHead className="whitespace-nowrap text-white">Frequency</TableHead>
                <TableHead className="min-w-[180px] text-white">
                  Starting Fee (USD)
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && displayRecords.length === 0 ? (
                <InlineTableLoader
                  colSpan={5 + custom.fields.length}
                  message="Loading charge sheet records..."
                />
              ) : (
                filteredRecords.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell className="font-medium">{record.service}</TableCell>
                    <TableCell className="max-w-[320px] whitespace-normal">
                      {displayCell(record.description)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {displayCell(record.frequency)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {displayCell(record.startingFee)}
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
                      colSpan={5 + custom.fields.length}
                      className="text-center text-muted-foreground"
                    >
                      {displayRecords.length === 0
                        ? 'No charge sheet records yet. Click "Add Record" to create one.'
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
