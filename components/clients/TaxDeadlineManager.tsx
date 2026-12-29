"use client";

import { FormEvent, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { TaxDeadlineStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { formatStatusLabel } from "@/lib/table-status";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { canEditClientData } from "@/lib/permissions";
import { formatDate } from "@/lib/utils";
import { useCachedFetch } from "@/hooks/use-cached-fetch";

type TaxDeadline = {
  id: string;
  taxType: string;
  dueDate: string;
  status: TaxDeadlineStatus;
  notes: string | null;
};

export function TaxDeadlineManager({ clientId }: { clientId: string }) {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const canEdit = session?.user?.role && canEditClientData(session.user.role);
  const {
    data: deadlines = [],
    loading,
    refresh,
  } = useCachedFetch<TaxDeadline[]>({
    cacheKey: `tax-deadlines:${clientId}`,
    url: `/api/tax-deadlines?clientId=${clientId}`,
  });
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState({ taxType: "", dueDate: "", notes: "" });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const ok = await confirm({ action: "create" });
    if (!ok) return;

    const res = await fetch("/api/tax-deadlines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clientId, ...form }),
    });
    if (res.ok) {
      setShowForm(false);
      setForm({ taxType: "", dueDate: "", notes: "" });
      void refresh();
    }
  }

  async function markFiled(id: string) {
    const ok = await confirm({
      action: "update",
      title: "Mark as filed?",
      description: "This will update the tax deadline status to filed.",
    });
    if (!ok) return;

    await fetch("/api/tax-deadlines", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: TaxDeadlineStatus.FILED }),
    });
    void refresh();
  }

  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");

  const filteredDeadlines = useMemo(() => {
    const rows = deadlines.filter((d) =>
      matchesTableSearch(search, [
        d.taxType,
        formatDate(d.dueDate),
        d.dueDate,
        d.status,
        d.status.replace("_", " "),
        d.status !== TaxDeadlineStatus.FILED ? "Mark Filed" : "",
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (deadline) => rowTime(deadline.dueDate));
  }, [deadlines, search, tableOrder]);

  const pdfColumns = [
    { header: "Type", cell: (d: TaxDeadline) => d.taxType },
    { header: "Due", cell: (d: TaxDeadline) => formatDate(d.dueDate) },
    { header: "Status", cell: (d: TaxDeadline) => d.status.replace("_", " ") },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-lg">Tax Deadlines</CardTitle>
        {canEdit && (
          <Button size="sm" onClick={() => setShowForm(!showForm)}>
            {showForm ? "Cancel" : "Add Deadline"}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4 p-5 sm:p-6">
        {showForm && (
          <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1">
              <Label>Tax Type</Label>
              <Input
                value={form.taxType}
                onChange={(e) => setForm({ ...form, taxType: e.target.value })}
                placeholder="Sales Tax, Income Tax..."
                required
              />
            </div>
            <div className="space-y-1">
              <Label>Due Date</Label>
              <Input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                required
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full">Save</Button>
            </div>
          </form>
        )}
        <TableToolbar
          title="Tax Deadlines"
          pdfColumns={pdfColumns}
          pdfRows={filteredDeadlines}
          searchValue={search}
          onSearchChange={setSearch}
          extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
        />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <InlineTableLoader colSpan={4} message="Loading tax deadlines..." />
            ) : (
              filteredDeadlines.map((d) => (
              <TableRow key={d.id}>
                <TableCell>{d.taxType}</TableCell>
                <TableCell>{formatDate(d.dueDate)}</TableCell>
                <TableCell>
                  <StatusCell value={formatStatusLabel(d.status)} />
                </TableCell>
                <TableCell>
                  {canEdit && d.status !== TaxDeadlineStatus.FILED && (
                    <Button size="sm" variant="outline" onClick={() => markFiled(d.id)}>
                      Mark Filed
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))
            )}
            {!loading && filteredDeadlines.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="text-center text-muted-foreground">
                  {deadlines.length === 0
                    ? "No tax deadlines."
                    : "No deadlines match your search."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
