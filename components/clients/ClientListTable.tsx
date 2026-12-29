"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Eye,
  LockKeyhole,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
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
  tableNameClassName,
} from "@/components/ui/table";
import { useConfirm } from "@/components/ui/confirm-provider";
import type { ClientCategoryName } from "@/lib/client-categories";
import {
  CLIENT_CATEGORY_LABELS,
  clientCategoryClassName,
} from "@/lib/client-categories";
import type { ClientListItem } from "@/lib/clients-data";
import { invalidateDeadlinePageCache, invalidatePageCache } from "@/lib/page-cache";
import {
  CLIENT_STATUS_OPTIONS,
  clientStatusLabel,
  type ClientStatusName,
} from "@/lib/client-status";
import { canEditClientData } from "@/lib/permissions";
import { ClientStatusDot } from "@/components/clients/ClientStatusDot";
import { ConfidentialDataViewButton, PinBoxes } from "@/components/clients/ConfidentialDataViewButton";
import { TableLoadingRows } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { VirtualizedTableBody } from "@/components/ui/virtualized-table-body";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { notifyNavigationStart } from "@/lib/navigation-events";
import {
  displayOrDash,
  formatTableEmail,
  formatTableName,
  formatTablePhone,
} from "@/lib/display-text";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import { companyMatchesDizaBrand, type DizaBrand } from "@/lib/diza-brand";

export type ClientRow = ClientListItem;
export type { DizaBrand };

type ClientListTableProps = {
  category?: ClientCategoryName;
  showCategory?: boolean;
  readOnly?: boolean;
  refreshKey?: number;
  dizaBrand?: DizaBrand;
};

function matchesDizaBrand(companyName: string | null | undefined, brand: DizaBrand) {
  return companyMatchesDizaBrand(companyName, brand);
}

function buildClientsUrl(category?: ClientCategoryName) {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  const query = params.toString();
  return `/api/clients${query ? `?${query}` : ""}`;
}

function buildClientsCacheKey(category?: ClientCategoryName) {
  return clientsPageCacheKey(category);
}

export function ClientListTable({
  category,
  showCategory = false,
  readOnly = false,
  refreshKey = 0,
  dizaBrand,
}: ClientListTableProps) {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const canEdit =
    !readOnly && !!session?.user?.role && canEditClientData(session.user.role);

  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [editing, setEditing] = useState<ClientRow | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    email: "",
    phone: "",
    status: "ACTIVE" as ClientStatusName,
  });
  const [editError, setEditError] = useState("");
  const [editConfidentialPin, setEditConfidentialPin] = useState("");
  const [editConfidentialValue, setEditConfidentialValue] = useState("");
  const [editConfidentialOriginal, setEditConfidentialOriginal] = useState("");
  const [editConfidentialUnlocked, setEditConfidentialUnlocked] =
    useState(false);
  const [editConfidentialLoading, setEditConfidentialLoading] = useState(false);

  const cacheKey = buildClientsCacheKey(category);
  const url = buildClientsUrl(category);

  const { data: fetchedClients, loading, refresh } = useCachedFetch<ClientRow[]>({
    cacheKey,
    url,
    parse: (data) => (Array.isArray(data) ? data : []),
  });

  useEffect(() => {
    if (Array.isArray(fetchedClients)) setClients(fetchedClients);
  }, [fetchedClients]);

  const filteredClients = useMemo(() => {
    const rows = clients.filter((client) => {
      if (dizaBrand && !matchesDizaBrand(client.companyName, dizaBrand)) return false;
      return matchesTableSearch(search, [
        client.name,
        client.companyName,
        client.email,
        client.phone,
        client.category,
        CLIENT_CATEGORY_LABELS[client.category as ClientCategoryName],
        client.status,
        clientStatusLabel(client.status),
      ]);
    });
    return sortRowsByOrder(rows, tableOrder, (client) => rowTime(client.createdAt));
  }, [clients, search, tableOrder, dizaBrand]);

  const pdfColumns = useMemo(() => {
    const cols = [
      {
        header: "Client name",
        cell: (c: ClientRow) => displayOrDash(formatTableName(c.name)),
      },
      {
        header: "Company",
        cell: (c: ClientRow) => displayOrDash(formatTableName(c.companyName)),
      },
      {
        header: "Email",
        cell: (c: ClientRow) => displayOrDash(formatTableEmail(c.email)),
      },
      {
        header: "Phone",
        cell: (c: ClientRow) => displayOrDash(formatTablePhone(c.phone)),
      },
    ];
    if (showCategory) {
      cols.push({
        header: "Type",
        cell: (c: ClientRow) => CLIENT_CATEGORY_LABELS[c.category],
      });
    }
    cols.push({
      header: "Status",
      cell: (c: ClientRow) => clientStatusLabel(c.status),
    });
    return cols;
  }, [showCategory]);

  useEffect(() => {
    if (refreshKey > 0) {
      invalidatePageCache("clients:");
      refresh();
    }
  }, [refreshKey, refresh]);

  function openEdit(client: ClientRow) {
    setEditError("");
    setEditing(client);
    setEditForm({
      name: client.name,
      email: client.email ?? "",
      phone: client.phone ?? "",
      status: client.status as ClientStatusName,
    });
    setEditConfidentialPin("");
    setEditConfidentialValue("");
    setEditConfidentialOriginal("");
    setEditConfidentialUnlocked(false);
    setEditConfidentialLoading(false);
  }

  function closeEdit() {
    setEditing(null);
    setEditError("");
    setEditConfidentialPin("");
    setEditConfidentialValue("");
    setEditConfidentialOriginal("");
    setEditConfidentialUnlocked(false);
    setEditConfidentialLoading(false);
  }

  async function unlockEditConfidential() {
    if (!editing) return;

    setEditError("");
    setEditConfidentialLoading(true);
    const response = await fetch(
      `/api/clients/${editing.id}/confidential`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          pin: editConfidentialPin,
          operation: "update",
        }),
      },
    );
    const data = await response.json().catch(() => ({}));
    setEditConfidentialLoading(false);

    if (response.ok) {
      const value =
        typeof data.confidentialData === "string"
          ? data.confidentialData
          : "";
      setEditConfidentialValue(value);
      setEditConfidentialOriginal(value);
      setEditConfidentialUnlocked(true);
      return;
    }

    setEditConfidentialUnlocked(false);
    setEditError(
      typeof data.error === "string"
        ? data.error
        : "Confidential data could not be unlocked.",
    );
  }

  async function handleEditSubmit(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;

    const ok = await confirm({ action: "update", title: "Save client changes?" });
    if (!ok) return;

    setEditError("");
    const res = await fetch(`/api/clients/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
        status: editForm.status,
      }),
    });

    if (res.ok) {
      const saved: ClientRow = await res.json();
      setClients((prev) =>
        prev.map((c) =>
          c.id === saved.id
            ? {
                ...c,
                name: saved.name,
                email: saved.email,
                phone: saved.phone,
                status: saved.status,
              }
            : c
        )
      );
      invalidatePageCache("clients:");

      if (
        editConfidentialUnlocked &&
        editConfidentialValue !== editConfidentialOriginal
      ) {
        const confidentialResponse = await fetch(
          `/api/clients/${editing.id}/confidential`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({
              pin: editConfidentialPin,
              confidentialData: editConfidentialValue,
            }),
          },
        );
        const confidentialResult = await confidentialResponse
          .json()
          .catch(() => ({}));

        if (!confidentialResponse.ok) {
          setEditError(
            typeof confidentialResult.error === "string"
              ? confidentialResult.error
              : "Client details were saved, but confidential data could not be updated.",
          );
          return;
        }
      }

      closeEdit();
      return;
    }

    if (res.status === 404) {
      invalidatePageCache("clients:");
      await refresh();
      closeEdit();
      setEditError("This client no longer exists. The list has been refreshed.");
      return;
    }

    setEditError("Failed to update client. Please try again.");
  }

  async function handleDelete(client: ClientRow) {
    const ok = await confirm({
      action: "delete",
      title: "Delete client?",
      description: `This will permanently delete ${client.name} and related records.`,
    });
    if (!ok) return;

    const res = await fetch(`/api/clients/${client.id}`, { method: "DELETE" });
    if (res.ok) {
      setClients((prev) => prev.filter((c) => c.id !== client.id));
      invalidatePageCache("clients:");
      invalidateDeadlinePageCache();
      return;
    }

    if (res.status === 404) {
      invalidatePageCache("clients:");
      invalidateDeadlinePageCache();
      await refresh();
    }
  }

  const colSpan = 7 + (showCategory ? 1 : 0) + (canEdit ? 1 : 0);

  return (
    <div className="space-y-4">
      <TableToolbar
        title="Clients"
        pdfColumns={pdfColumns}
        pdfRows={filteredClients}
        extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
        searchValue={search}
        onSearchChange={setSearch}
      />

      <Card className="overflow-hidden rounded-none border-x border-b border-t-0 shadow-none">
        <CardContent className="overflow-x-auto p-0 sm:p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap px-3.5">Client name</TableHead>
                <TableHead className="whitespace-nowrap px-3.5">Company</TableHead>
                <TableHead className="whitespace-nowrap px-3.5">Email</TableHead>
                <TableHead className="whitespace-nowrap px-3.5">Phone</TableHead>
                {showCategory && (
                  <TableHead className="whitespace-nowrap">Type</TableHead>
                )}
                <TableHead className="whitespace-nowrap">Status</TableHead>
                <TableHead className="whitespace-nowrap">
                  Confidential Data
                </TableHead>
                <TableHead className="whitespace-nowrap">View details</TableHead>
                {canEdit && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            {loading ? (
              <TableBody>
                <TableLoadingRows colSpan={colSpan} rows={6} />
              </TableBody>
            ) : (
              <VirtualizedTableBody
                items={filteredClients}
                colSpan={colSpan}
                estimateSize={52}
                empty={
                  <TableRow>
                    <TableCell
                      colSpan={colSpan}
                      className="text-center text-muted-foreground"
                    >
                      {clients.length === 0
                        ? "No clients found."
                        : "No clients match your search."}
                    </TableCell>
                  </TableRow>
                }
                renderRow={(client) => (
                  <TableRow key={client.id}>
                    <TableCell className={`min-w-[160px] max-w-[280px] whitespace-normal ${tableNameClassName}`}>
                      {displayOrDash(formatTableName(client.name))}
                    </TableCell>
                    <TableCell className={`min-w-[140px] max-w-[240px] whitespace-normal ${tableNameClassName}`}>
                      {displayOrDash(formatTableName(client.companyName))}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[#475467]">
                      {displayOrDash(formatTableEmail(client.email))}
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-[#475467]">
                      {displayOrDash(formatTablePhone(client.phone))}
                    </TableCell>
                    {showCategory && (
                      <TableCell className="whitespace-nowrap">
                        <span className={`${clientCategoryClassName(client.category)} table-meta`}>
                          {CLIENT_CATEGORY_LABELS[client.category]}
                        </span>
                      </TableCell>
                    )}
                    <TableCell className="whitespace-nowrap">
                      <ClientStatusDot status={client.status} className="table-meta" />
                    </TableCell>
                    <TableCell>
                      <ConfidentialDataViewButton
                        clientId={client.id}
                        clientName={client.name}
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Link
                        href={`/clients/${client.id}`}
                        prefetch
                        onClick={() =>
                          notifyNavigationStart(`/clients/${client.id}`)
                        }
                        className="table-meta inline-flex items-center gap-1 font-medium text-[#1b5c40] hover:underline"
                      >
                        View details
                        <ArrowRight className="h-3 w-3 -rotate-45" />
                      </Link>
                    </TableCell>
                    {canEdit && (
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEdit(client)}
                            aria-label={`Edit ${client.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-red-600"
                            onClick={() => handleDelete(client)}
                            aria-label={`Delete ${client.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )}
              />
            )}
          </Table>
        </CardContent>
      </Card>

      {editing ? (
      <Dialog open onOpenChange={(open) => !open && closeEdit()}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditSubmit} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={editForm.name}
                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phone">Phone</Label>
              <Input
                id="edit-phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Status</Label>
              <Select
                value={editForm.status}
                onValueChange={(v) =>
                  setEditForm({ ...editForm, status: v as ClientStatusName })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CLIENT_STATUS_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      <ClientStatusDot status={option.value} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/60 p-4 sm:col-span-2">
              <div className="flex items-center gap-2">
                <LockKeyhole className="h-4 w-4 text-amber-700" />
                <Label className="text-amber-900">Confidential Data</Label>
              </div>
              {!editConfidentialUnlocked ? (
                <>
                  <p className="text-xs text-amber-800">
                    Enter the four-digit PIN to unlock and change this field.
                    The attempt will be recorded in the Activity Log.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <PinBoxes
                      idPrefix="edit-confidential-pin"
                      value={editConfidentialPin}
                      onChange={setEditConfidentialPin}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={unlockEditConfidential}
                      disabled={
                        editConfidentialLoading ||
                        editConfidentialPin.length !== 4
                      }
                    >
                      <Eye className="h-4 w-4" />
                      {editConfidentialLoading ? "Checking..." : "Unlock"}
                    </Button>
                  </div>
                </>
              ) : (
                <Textarea
                  value={editConfidentialValue}
                  onChange={(event) =>
                    setEditConfidentialValue(event.target.value)
                  }
                  rows={5}
                  placeholder="Enter confidential client information..."
                  className="bg-white"
                />
              )}
            </div>
            {editError && (
              <p className="text-sm text-red-600 sm:col-span-2">{editError}</p>
            )}
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit">Save Changes</Button>
              <Button type="button" variant="outline" onClick={closeEdit}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
      ) : null}
    </div>
  );
}
