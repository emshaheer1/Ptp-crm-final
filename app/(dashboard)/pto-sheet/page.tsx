"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CheckCircle2, ClipboardList, Plus } from "lucide-react";
import { useSession } from "next-auth/react";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-provider";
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
import { LoadingOverlay } from "@/components/ui/loading";
import { PtoStaffBlockCard } from "@/components/pto/pto-staff-block";
import { PtoStaffNameSelect } from "@/components/pto/pto-staff-name-select";
import { PtoYearSelect } from "@/components/pto/pto-year-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { canEditPtoSheet } from "@/lib/permissions";
import { notifyPtoRequestsUpdated } from "@/lib/pto-request-events";
import {
  DEFAULT_PTO_YEAR,
  PTO_APPROVERS,
  PTO_REGISTER_EMPTY,
  displayApprovedBy,
  displayStaffName,
  employeePtoEmail,
  fromDateInputValue,
  isPtoRegisterComplete,
  isValidPtoRegisterHours,
  ptoHoursToDaysLabel,
  ptoSheetCacheKey,
  type PtoEntry,
  type PtoStaffBlock,
} from "@/lib/pto-sheet";

type PtoSheetPayload = {
  blocks: PtoStaffBlock[];
  canEdit?: boolean;
};

export default function PtoSheetPage() {
  const { data: session } = useSession();
  const confirm = useConfirm();
  const role = session?.user?.role;
  const canEdit = !!role && canEditPtoSheet(role);
  const isEmployee = role === Role.EMPLOYEE;

  const [year, setYear] = useState(DEFAULT_PTO_YEAR);
  const [selectedBlockId, setSelectedBlockId] = useState("");
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [showRegisterSuccess, setShowRegisterSuccess] = useState(false);
  const [staffForm, setStaffForm] = useState({
    staffName: "",
    employeeEmail: "",
    effectiveDate: `01/01/${DEFAULT_PTO_YEAR}`,
    totalHoursMax: "56",
    totalApplied: "0",
    remaining: "56",
  });
  const [registerForm, setRegisterForm] = useState(PTO_REGISTER_EMPTY);

  const { data, loading, refresh } = useCachedFetch<PtoSheetPayload>({
    cacheKey: `${ptoSheetCacheKey(year)}:${role ?? "anon"}`,
    url: `/api/pto-sheet?year=${year}`,
  });

  const blocks = data?.blocks ?? [];

  useEffect(() => {
    setSearch("");
    setStaffForm((prev) => ({
      ...prev,
      effectiveDate: `01/01/${year}`,
    }));
  }, [year]);

  useEffect(() => {
    if (blocks.length === 0) {
      setSelectedBlockId("");
      return;
    }
    if (!blocks.some((block) => block.id === selectedBlockId)) {
      setSelectedBlockId(blocks[0].id);
    }
  }, [blocks, selectedBlockId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const selectedBlock = useMemo(
    () => blocks.find((block) => block.id === selectedBlockId) ?? null,
    [blocks, selectedBlockId],
  );

  useEffect(() => {
    if (selectedBlock) {
      setRegisterForm((prev) => ({
        ...prev,
        staffName: selectedBlock.staffName,
        employeeEmail:
          selectedBlock.employeeEmail ||
          (session?.user?.username
            ? employeePtoEmail(session.user.username)
            : prev.employeeEmail),
      }));
    }
  }, [selectedBlock, session?.user?.username]);

  const staffOptions = useMemo(
    () =>
      blocks.map((block) => ({
        id: block.id,
        staffName: block.staffName,
        displayName: displayStaffName(block.staffName),
      })),
    [blocks],
  );

  const pdfRows = useMemo(() => {
    if (!selectedBlock) return [];
    const rows = selectedBlock.entries.map((entry) => ({ block: selectedBlock, entry }));
    return sortRowsByOrder(rows, tableOrder, (row) => rowTime(row.entry.ptoDate));
  }, [selectedBlock, tableOrder]);

  const pdfColumns = [
    { header: "Staff", cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.block.staffName },
    {
      header: "Email",
      cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.block.employeeEmail || "—",
    },
    { header: "Date", cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.entry.ptoDate || "—" },
    { header: "Hours", cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.entry.hours || "—" },
    {
      header: "Approved by",
      cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) =>
        displayApprovedBy(row.entry.approvedBy) || "—",
    },
    { header: "Reason", cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.entry.reason || "—" },
    { header: "Total Max", cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.block.totalHoursMax },
    {
      header: "Total Applied",
      cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.block.totalApplied,
    },
    { header: "Remaining", cell: (row: { block: PtoStaffBlock; entry: PtoEntry }) => row.block.remaining },
  ];

  async function handleAddStaff(e: FormEvent) {
    e.preventDefault();
    if (!canEdit || !staffForm.staffName.trim()) return;

    const ok = await confirm({ action: "create" });
    if (!ok) return;

    const res = await fetch("/api/pto-sheet/block", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ year, ...staffForm }),
    });

    if (res.ok) {
      const block = await res.json();
      setShowStaffForm(false);
      setStaffForm({
        staffName: "",
        employeeEmail: "",
        effectiveDate: `01/01/${year}`,
        totalHoursMax: "56",
        totalApplied: "0",
        remaining: "56",
      });
      setSelectedBlockId(block.id);
      await refresh();
    }
  }

  const canSubmitRegister = useMemo(() => {
    return isPtoRegisterComplete(registerForm);
  }, [registerForm]);

  async function handleRegister(e: FormEvent) {
    e.preventDefault();
    if (!canSubmitRegister) return;

    const matchedBlock = blocks.find(
      (block) => block.staffName === registerForm.staffName,
    );
    const employeeEmail =
      matchedBlock?.employeeEmail?.trim() ||
      (session?.user?.username ? employeePtoEmail(session.user.username) : "");

    const res = await fetch("/api/pto-sheet/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        year,
        ...registerForm,
        employeeEmail,
        ptoDate: fromDateInputValue(registerForm.ptoDate),
      }),
    });

    if (res.ok) {
      setShowRegisterForm(false);
      setRegisterForm((prev) => ({
        ...prev,
        ptoDate: "",
        hours: "",
        reason: "",
        approverName: "",
      }));
      notifyPtoRequestsUpdated();
      setShowRegisterSuccess(true);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="page-title">PTO Sheet</h1>
          <p className="page-subtitle">
            {isEmployee && !canEdit
              ? `Your paid time off — ${year}`
              : `Office staff paid time off — ${year}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <PtoYearSelect value={year} onChange={setYear} />
          {canEdit && staffOptions.length > 0 && (
            <PtoStaffNameSelect
              value={selectedBlockId}
              onChange={setSelectedBlockId}
              staff={staffOptions}
            />
          )}
          <Button
            onClick={() => setShowRegisterForm(true)}
            disabled={isEmployee && !canEdit && !selectedBlock}
          >
            <ClipboardList className="mr-1 h-4 w-4" />
            PTO Register
          </Button>
          {canEdit && (
            <Button variant="outline" onClick={() => setShowStaffForm(true)}>
              <Plus className="mr-1 h-4 w-4" />
              Add Staff Block
            </Button>
          )}
        </div>
      </div>

      {loading && blocks.length === 0 ? (
        <Card>
          <CardContent className="py-8">
            <LoadingOverlay
              message="Loading PTO sheet..."
              minHeight="min-h-[160px]"
            />
          </CardContent>
        </Card>
      ) : selectedBlock ? (
        <PtoStaffBlockCard
          block={selectedBlock}
          search={search}
          tableOrder={tableOrder}
          onTableOrderChange={setTableOrder}
          onRefresh={refresh}
          onSearchChange={setSearch}
          toolbarTitle={`PTO Sheet ${year} — ${displayStaffName(selectedBlock.staffName)}`}
          pdfColumns={pdfColumns}
          pdfRows={pdfRows}
          pdfLandscape
        />
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            {blocks.length === 0
              ? isEmployee && !canEdit
                ? `No PTO sheet was found for your account in ${year}. Contact an admin if this looks wrong.`
                : `No staff blocks for ${year} yet. Click Add Staff Block to create one.`
              : "Select a staff member to view their PTO table."}
          </CardContent>
        </Card>
      )}

      <Dialog open={showRegisterForm} onOpenChange={setShowRegisterForm}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>PTO Register — {year}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="registerStaffName">Employee Name</Label>
                {canEdit && staffOptions.length > 0 ? (
                  <Select
                    required
                    value={registerForm.staffName}
                    onValueChange={(value) => {
                      const block = blocks.find((item) => item.staffName === value);
                      setRegisterForm({
                        ...registerForm,
                        staffName: value,
                        employeeEmail: block?.employeeEmail ?? registerForm.employeeEmail,
                      });
                    }}
                  >
                    <SelectTrigger id="registerStaffName">
                      <SelectValue placeholder="Select employee" />
                    </SelectTrigger>
                    <SelectContent>
                      {staffOptions.map((person) => (
                        <SelectItem key={person.id} value={person.staffName}>
                          {person.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    id="registerStaffName"
                    required
                    readOnly={isEmployee && !canEdit}
                    value={
                      isEmployee && !canEdit
                        ? displayStaffName(registerForm.staffName) ||
                          session?.user?.firstName ||
                          ""
                        : registerForm.staffName
                    }
                    onChange={(e) =>
                      setRegisterForm({ ...registerForm, staffName: e.target.value })
                    }
                  />
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="registerDate">Date</Label>
                <Input
                  id="registerDate"
                  type="date"
                  required
                  value={registerForm.ptoDate}
                  onChange={(e) => setRegisterForm({ ...registerForm, ptoDate: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="registerHours">Hours</Label>
                <Input
                  id="registerHours"
                  type="number"
                  inputMode="numeric"
                  min={4}
                  step={4}
                  required
                  value={registerForm.hours}
                  onChange={(e) =>
                    setRegisterForm({ ...registerForm, hours: e.target.value })
                  }
                />
                {registerForm.hours.trim() !== "" &&
                  !isValidPtoRegisterHours(registerForm.hours) && (
                    <p className="text-sm text-red-600">
                      Minimum is 4 hours. Use 4, 8, 12, 16… (half-day increments).
                    </p>
                  )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="registerDays">Days</Label>
                <Input
                  id="registerDays"
                  readOnly
                  tabIndex={-1}
                  value={ptoHoursToDaysLabel(registerForm.hours)}
                  placeholder="Fills from hours"
                />
              </div>
              <p className="sm:col-span-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                You can ask for a half-day leave (4 hours = half day, 8 hours = 1 day).
                There is no compensation for 1 hour, 2 hours, or 3 hours.
              </p>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="registerReason">Reason</Label>
                <Textarea
                  id="registerReason"
                  required
                  value={registerForm.reason}
                  onChange={(e) => setRegisterForm({ ...registerForm, reason: e.target.value })}
                  rows={2}
                />
              </div>

              <div className="space-y-2 sm:col-span-2">
                <p className="text-sm text-muted-foreground">
                  Please choose the person responsible for approving this request. Once confirmed,
                  your registration form will be submitted for their review.
                </p>
                <Label htmlFor="registerApprover">Approver</Label>
                <Select
                  required
                  value={registerForm.approverName}
                  onValueChange={(value) =>
                    setRegisterForm({ ...registerForm, approverName: value })
                  }
                >
                  <SelectTrigger id="registerApprover">
                    <SelectValue placeholder="Select approver" />
                  </SelectTrigger>
                  <SelectContent>
                    {PTO_APPROVERS.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={!canSubmitRegister}>
                Register PTO
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowRegisterForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showRegisterSuccess} onOpenChange={setShowRegisterSuccess}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>PTO request submitted</DialogTitle>
          </DialogHeader>
          <div className="flex items-start gap-3 py-2">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
            <p className="text-sm text-muted-foreground">
              Your PTO registration has been submitted for approval. You will be notified once it
              has been reviewed.
            </p>
          </div>
          <div className="flex justify-end">
            <Button onClick={() => setShowRegisterSuccess(false)}>Close</Button>
          </div>
        </DialogContent>
      </Dialog>

      {canEdit && (
        <Dialog open={showStaffForm} onOpenChange={setShowStaffForm}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>Add Staff Block — {year}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAddStaff} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="staffName">Staff Name</Label>
                  <Input
                    id="staffName"
                    required
                    value={staffForm.staffName}
                    onChange={(e) => setStaffForm({ ...staffForm, staffName: e.target.value })}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="staffEmail">Employee Email</Label>
                  <Input
                    id="staffEmail"
                    type="email"
                    value={staffForm.employeeEmail}
                    onChange={(e) => setStaffForm({ ...staffForm, employeeEmail: e.target.value })}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="effectiveDate">Effective Date</Label>
                  <Input
                    id="effectiveDate"
                    value={staffForm.effectiveDate}
                    onChange={(e) => setStaffForm({ ...staffForm, effectiveDate: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button type="submit">Create Block</Button>
                <Button type="button" variant="outline" onClick={() => setShowStaffForm(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
