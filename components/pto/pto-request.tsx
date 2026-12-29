"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useConfirm } from "@/components/ui/confirm-provider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InlineTableLoader } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PtoYearSelect } from "@/components/pto/pto-year-select";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import {
  DEFAULT_PTO_YEAR,
  displayStaffName,
  isPtoApproverForRequest,
  ptoHoursToDaysLabel,
  ptoRequestsCacheKey,
} from "@/lib/pto-sheet";
import { canManagePtoRequests } from "@/lib/permissions";
import { invalidatePageCache } from "@/lib/page-cache";
import { notifyPtoRequestsUpdated } from "@/lib/pto-request-events";
import { matchesTableSearch } from "@/lib/table-search";
import { formatDateTime } from "@/lib/utils";

type PtoRequestItem = {
  id: string;
  year: number;
  staffName: string;
  employeeEmail: string;
  requesterName: string;
  requesterEmail: string;
  ptoDate: string;
  hours: string;
  reason: string;
  approverName: string;
  status: "PENDING" | "APPROVED" | "DENIED";
  decidedByEmail?: string | null;
  decidedAt?: string | Date | null;
  createdAt: string | Date;
};

type PtoRequestsPayload = {
  requests: PtoRequestItem[];
};

const STATUS_VARIANTS: Record<
  PtoRequestItem["status"],
  "default" | "secondary" | "destructive" | "success" | "warning"
> = {
  PENDING: "warning",
  APPROVED: "success",
  DENIED: "destructive",
};

export function PtoRequest() {
  const confirm = useConfirm();
  const { data: session } = useSession();
  const canManage = !!session?.user && canManagePtoRequests(session.user);
  const canDecideRequest = (approverName: string) =>
    !!session?.user &&
    canManage &&
    isPtoApproverForRequest(session.user, approverName);
  const [year, setYear] = useState(DEFAULT_PTO_YEAR);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [details, setDetails] = useState<PtoRequestItem | null>(null);
  const [detailsError, setDetailsError] = useState<string | null>(null);

  const { data, loading, refresh } = useCachedFetch<PtoRequestsPayload>({
    cacheKey: ptoRequestsCacheKey(year, "ALL"),
    url: `/api/pto-sheet/requests?year=${year}`,
  });

  const requests = data?.requests ?? [];

  useEffect(() => {
    setSearch("");
    void refresh();
  }, [year, refresh]);

  const filteredRequests = useMemo(() => {
    const rows = requests.filter((request) =>
      matchesTableSearch(search, [
        request.staffName,
        displayStaffName(request.staffName),
        request.employeeEmail,
        request.requesterName,
        request.requesterEmail,
        request.ptoDate,
        request.hours,
        request.reason,
        request.approverName,
        request.status,
        formatDateTime(request.createdAt),
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (request) =>
      rowTime(request.createdAt) ?? rowTime(request.ptoDate),
    );
  }, [requests, search, tableOrder]);

  const pdfColumns = [
    { header: "Submitted", cell: (row: PtoRequestItem) => formatDateTime(row.createdAt) },
    { header: "Employee", cell: (row: PtoRequestItem) => displayStaffName(row.staffName) },
    { header: "Email", cell: (row: PtoRequestItem) => row.employeeEmail },
    { header: "Date", cell: (row: PtoRequestItem) => row.ptoDate },
    { header: "Hours", cell: (row: PtoRequestItem) => row.hours },
    { header: "Approver", cell: (row: PtoRequestItem) => row.approverName },
    { header: "Status", cell: (row: PtoRequestItem) => row.status },
    { header: "Submitted By", cell: (row: PtoRequestItem) => row.requesterName },
  ];

  async function openRequestDetails(id: string) {
    setDetailsOpen(true);
    setDetailsLoading(true);
    setDetailsError(null);
    setDetails(null);

    try {
      const res = await fetch(`/api/pto-sheet/request/${id}`, { credentials: "same-origin" });
      if (!res.ok) {
        setDetailsError("Failed to load request details.");
        return;
      }
      const payload = await res.json();
      setDetails(payload.request ?? payload);
    } catch {
      setDetailsError("Failed to load request details.");
    } finally {
      setDetailsLoading(false);
    }
  }

  async function decideRequest(
    id: string,
    decision: "APPROVED" | "DENIED",
    approverName: string,
  ) {
    if (!canDecideRequest(approverName)) return;
    const ok = await confirm({
      action: "update",
      title: `Confirm ${decision === "APPROVED" ? "approval" : "denial"}`,
      description: `Are you sure you want to ${decision.toLowerCase()} this PTO request?`,
      confirmLabel: decision === "APPROVED" ? "Approve" : "Deny",
    });
    if (!ok) return;

    const res = await fetch(`/api/pto-sheet/request/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });

    if (res.ok) {
      setDetailsOpen(false);
      setDetails(null);
      invalidatePageCache("pto-sheet:");
      invalidatePageCache("pto-requests:");
      notifyPtoRequestsUpdated();
      await refresh();
    }
  }

  async function clearAll() {
    const pin = await confirm({
      action: "delete",
      requirePin: true,
      title: "Clear PTO requests?",
      description: `Enter the PIN to permanently remove all PTO requests for ${year}. This cannot be undone.`,
      confirmLabel: "Clear all",
    });
    if (!pin) return;

    const res = await fetch(`/api/pto-sheet/requests?year=${year}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin }),
    });
    if (res.ok) {
      invalidatePageCache("pto-requests:");
      notifyPtoRequestsUpdated();
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="page-title">PTO Request</h1>
          <p className="page-subtitle">Review and approve employee PTO registration requests</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PtoYearSelect value={year} onChange={setYear} />
          {canManage && (
            <Button
              variant="destructive"
              size="sm"
              className="h-8 gap-1.5 px-2.5 text-xs"
              onClick={() => void clearAll()}
              disabled={requests.length === 0}
            >
              <Trash2 className="h-3 w-3" />
              Clear all
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardContent className="overflow-x-auto p-5 sm:p-6">
          <TableToolbar
            title={`PTO Request ${year}`}
            pdfColumns={pdfColumns}
            pdfRows={filteredRequests}
            pdfLandscape
            searchValue={search}
            onSearchChange={setSearch}
            extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          />
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead className="whitespace-nowrap text-white">Submitted</TableHead>
                <TableHead className="whitespace-nowrap text-white">Employee</TableHead>
                <TableHead className="whitespace-nowrap text-white">Email</TableHead>
                <TableHead className="whitespace-nowrap text-white">Date</TableHead>
                <TableHead className="whitespace-nowrap text-white">Hours</TableHead>
                <TableHead className="whitespace-nowrap text-white">Approver</TableHead>
                <TableHead className="whitespace-nowrap text-white">Status</TableHead>
                <TableHead className="whitespace-nowrap text-white">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && requests.length === 0 ? (
                <InlineTableLoader colSpan={8} message="Loading PTO requests..." />
              ) : (
                filteredRequests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="whitespace-nowrap text-sm">
                      {formatDateTime(request.createdAt)}
                    </TableCell>
                    <TableCell className="font-medium">
                      {displayStaffName(request.staffName)}
                    </TableCell>
                    <TableCell>{request.employeeEmail}</TableCell>
                    <TableCell>{request.ptoDate}</TableCell>
                    <TableCell>{request.hours}</TableCell>
                    <TableCell>{request.approverName}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANTS[request.status]}>{request.status}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => void openRequestDetails(request.id)}
                      >
                        View details
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
              {!loading && filteredRequests.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                    {requests.length === 0
                      ? `No PTO requests for ${year}.`
                      : "No entries match your search."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>PTO Request Details</DialogTitle>
          </DialogHeader>

          {detailsLoading ? (
            <div className="py-6 text-muted-foreground">Loading…</div>
          ) : detailsError ? (
            <div className="py-6 text-red-600">{detailsError}</div>
          ) : details ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-sm font-medium">Employee</p>
                  <p className="text-sm text-muted-foreground">
                    {displayStaffName(details.staffName)}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Email</p>
                  <p className="text-sm text-muted-foreground">{details.employeeEmail}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Date</p>
                  <p className="text-sm text-muted-foreground">{details.ptoDate}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Hours</p>
                  <p className="text-sm text-muted-foreground">{details.hours}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Days</p>
                  <p className="text-sm text-muted-foreground">
                    {ptoHoursToDaysLabel(details.hours) || "—"}
                  </p>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-sm font-medium">Reason</p>
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                    {details.reason}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Approver</p>
                  <p className="text-sm text-muted-foreground">{details.approverName}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Status</p>
                  <p className="text-sm text-muted-foreground">{details.status}</p>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <p className="text-sm font-medium">Submitted by</p>
                  <p className="text-sm text-muted-foreground">
                    {details.requesterName} ({details.requesterEmail})
                  </p>
                </div>
              </div>

              {canDecideRequest(details.approverName) && (
                <div className="flex gap-2 pt-2">
                  <Button
                    type="button"
                    disabled={details.status !== "PENDING"}
                    onClick={() =>
                      void decideRequest(details.id, "APPROVED", details.approverName)
                    }
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    Approved
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={details.status !== "PENDING"}
                    onClick={() =>
                      void decideRequest(details.id, "DENIED", details.approverName)
                    }
                  >
                    Denied
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-6 text-muted-foreground">No request selected.</div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
