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
  CrmClientSelect,
  crmClientBusinessName,
  toCrmClientOption,
} from "@/components/ui/crm-client-select";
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
import { TableToolbar } from "@/components/ui/table-toolbar";
import { VirtualizedTableBody } from "@/components/ui/virtualized-table-body";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { firstRowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { AddCustomFieldButton } from "@/components/custom-fields/add-custom-field-button";
import {
  CustomFieldCells,
  CustomFieldEditFields,
  CustomFieldHeads,
  customFieldPdfColumns,
} from "@/components/custom-fields/custom-field-columns";
import { useCustomFieldForm, useCustomTableFields } from "@/hooks/use-custom-table-fields";
import {
  fromDateInputValue,
  toDateInputValue,
} from "@/lib/pto-sheet";
import {
  MAIL_TRACKING_CACHE_KEY,
  MAIL_TRACKING_EMPTY_FORM,
  mailTrackingColoredTextClass,
  type MailTrackingRecord,
} from "@/lib/mail-tracking";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { readPageCache } from "@/lib/page-cache";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import { cn } from "@/lib/utils";

type Client = { id: string; name: string; companyName?: string | null };

function displayCell(value: string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return value;
}

function ColoredTextCell({ value }: { value: string | null | undefined }) {
  if (!value?.trim()) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className={cn(mailTrackingColoredTextClass(value))}>{value.trim()}</span>
  );
}

export function MailTrackingTable() {
  const confirm = useConfirm();
  const cachedClients = readPageCache<Client[]>(clientsPageCacheKey());
  const [clients, setClients] = useState<Client[]>(
    cachedClients?.map(toCrmClientOption) ?? [],
  );
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<MailTrackingRecord | null>(null);
  const [form, setForm] = useState(MAIL_TRACKING_EMPTY_FORM);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const custom = useCustomTableFields({ module: "mail-tracking" });
  const customForm = useCustomFieldForm(custom);
  const {
    data: records = [],
    loading,
    refresh,
  } = useCachedFetch<MailTrackingRecord[]>({
    cacheKey: MAIL_TRACKING_CACHE_KEY,
    url: "/api/workflow/mail-tracking",
  });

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

  function resetForm() {
    setForm(MAIL_TRACKING_EMPTY_FORM);
    setShowForm(false);
    setEditing(null);
    customForm.clear();
  }

  function openEdit(record: MailTrackingRecord) {
    setEditing(record);
    setForm({
      mailingDate: toDateInputValue(record.mailingDate),
      clientId: record.clientId ?? "",
      clientName: record.clientName,
      companyName: record.companyName,
      documentType: record.documentType,
      description: record.description,
      trackingNumber: record.trackingNumber,
      receivingDate: toDateInputValue(record.receivingDate),
    });
    customForm.load(record.id);
  }

  function handleClientChange(clientId: string) {
    const client = clients.find((c) => c.id === clientId);
    setForm((prev) => ({
      ...prev,
      clientId,
      clientName: client?.name ?? prev.clientName,
      companyName: client ? crmClientBusinessName(client) : prev.companyName,
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.clientName.trim()) return;

    const ok = await confirm({ action: editing ? "update" : "create" });
    if (!ok) return;

    const payload = {
      mailingDate: fromDateInputValue(form.mailingDate),
      clientId: form.clientId || undefined,
      clientName: form.clientName.trim(),
      companyName: form.companyName.trim(),
      documentType: form.documentType.trim(),
      description: form.description.trim(),
      trackingNumber: form.trackingNumber.trim(),
      receivingDate: fromDateInputValue(form.receivingDate),
    };

    const res = await fetch("/api/workflow/mail-tracking", {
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

    const res = await fetch("/api/workflow/mail-tracking", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    if (res.ok) await refresh();
  }

  const filteredRecords = useMemo(() => {
    const rows = records.filter((record) =>
      matchesTableSearch(search, [
        record.mailingDate,
        record.clientName,
        record.companyName,
        record.documentType,
        record.description,
        record.trackingNumber,
        record.receivingDate,
        ...custom.searchValues(record.id),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (record) =>
      firstRowTime(record.mailingDate, record.receivingDate),
    );
  }, [records, search, custom, tableOrder]);

  const pdfColumns = [
    { header: "Mailing Date", cell: (r: MailTrackingRecord) => r.mailingDate },
    { header: "Client Name", cell: (r: MailTrackingRecord) => r.clientName },
    { header: "Company Name", cell: (r: MailTrackingRecord) => r.companyName },
    { header: "Document Type", cell: (r: MailTrackingRecord) => r.documentType },
    { header: "Description", cell: (r: MailTrackingRecord) => r.description },
    {
      header: "Tracking Number",
      cell: (r: MailTrackingRecord) => r.trackingNumber,
    },
    { header: "Receiving Date", cell: (r: MailTrackingRecord) => r.receivingDate },
    ...customFieldPdfColumns(custom),
  ];

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="mailingDate">Mailing Date</Label>
        <Input
          id="mailingDate"
          type="date"
          value={form.mailingDate}
          onChange={(e) => setForm({ ...form, mailingDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="receivingDate">Receiving Date</Label>
        <Input
          id="receivingDate"
          type="date"
          value={form.receivingDate}
          onChange={(e) => setForm({ ...form, receivingDate: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="clientSelect">Client Name (from CRM)</Label>
        <CrmClientSelect
          id="clientSelect"
          clients={clients}
          value={form.clientId}
          onValueChange={handleClientChange}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="clientName">Client Name</Label>
        <Input
          id="clientName"
          required
          value={form.clientName}
          onChange={(e) =>
            setForm({ ...form, clientName: e.target.value, clientId: "" })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="companyName">Company Name</Label>
        <Input
          id="companyName"
          value={form.companyName}
          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="documentType">Document Type</Label>
        <Input
          id="documentType"
          value={form.documentType}
          onChange={(e) => setForm({ ...form, documentType: e.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="trackingNumber">Tracking Number</Label>
        <Input
          id="trackingNumber"
          value={form.trackingNumber}
          onChange={(e) => setForm({ ...form, trackingNumber: e.target.value })}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="description">Description</Label>
        <Textarea
          id="description"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          rows={2}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">Mail Tracking System</h1>
          <p className="page-subtitle">
            Track client mail and document deliveries
            {!loading && records.length > 0 && (
              <span className="ml-1">({records.length} records)</span>
            )}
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
            <CardTitle>New Mail Tracking Record</CardTitle>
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
            <DialogTitle>Edit Mail Tracking Record</DialogTitle>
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
            title="Mail Tracking System"
            pdfColumns={pdfColumns}
            pdfRows={filteredRecords}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            className="max-w-none"
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap text-white">
                  Mailing Date
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Client Name
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Company Name
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Document Type
                </TableHead>
                <TableHead className="min-w-[180px] text-white">Description</TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Tracking Number
                </TableHead>
                <TableHead className="whitespace-nowrap text-white">
                  Receiving Date
                </TableHead>
                <CustomFieldHeads custom={custom} branded />
                <TableHead className="text-white">Actions</TableHead>
              </TableRow>
            </TableHeader>
            {loading && records.length === 0 ? (
              <TableBody>
                <InlineTableLoader
                  colSpan={8 + custom.fields.length}
                  message="Loading mail tracking records..."
                />
              </TableBody>
            ) : (
              <VirtualizedTableBody
                items={filteredRecords}
                colSpan={8 + custom.fields.length}
                empty={
                  <TableRow>
                    <TableCell
                      colSpan={8 + custom.fields.length}
                      className="text-center text-muted-foreground"
                    >
                      {records.length === 0
                        ? 'No mail tracking records yet. Click "Add Record" to create one.'
                        : "No records match your search."}
                    </TableCell>
                  </TableRow>
                }
                renderRow={(record) => (
                  <TableRow key={record.id}>
                    <TableCell className="whitespace-nowrap">
                      {displayCell(record.mailingDate)}
                    </TableCell>
                    <TableCell className={tableNameClassName}>
                      {displayCell(record.clientName)}
                    </TableCell>
                    <TableCell className={tableNameClassName}>{displayCell(record.companyName)}</TableCell>
                    <TableCell>
                      <ColoredTextCell value={record.documentType} />
                    </TableCell>
                    <TableCell className="max-w-[280px] whitespace-normal">
                      {displayCell(record.description)}
                    </TableCell>
                    <TableCell>
                      <ColoredTextCell value={record.trackingNumber} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {displayCell(record.receivingDate)}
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
                )}
              />
            )}
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
