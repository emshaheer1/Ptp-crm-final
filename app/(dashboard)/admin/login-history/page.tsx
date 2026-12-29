"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  tableNameClassName,
} from "@/components/ui/table";
import { activityRoleLabel } from "@/lib/activity-log-display";
import { formatDateTime } from "@/lib/utils";
import { InlineTableLoader } from "@/components/ui/loading";
import { TableToolbar } from "@/components/ui/table-toolbar";
import { matchesTableSearch } from "@/lib/table-search";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";
import { usePageCacheSnapshot } from "@/hooks/use-page-cache-snapshot";
import { isPageCacheFresh, writePageCache } from "@/lib/page-cache";

function rolePillClass(role: string) {
  const normalized = role.toUpperCase();
  if (normalized === "ADMIN") return "table-meta bg-violet-50 text-violet-700";
  if (normalized === "MANAGER") return "table-meta bg-blue-50 text-blue-700";
  return "table-meta bg-emerald-50 text-emerald-700";
}

type LoginSession = {
  id: string;
  loginAt: string;
  logoutAt: string | null;
  ipAddress: string | null;
  user: {
    firstName: string;
    username: string;
    role: string;
  };
};

export default function LoginHistoryPage() {
  const cached = usePageCacheSnapshot<LoginSession[]>("admin:login-history");
  const [sessions, setSessions] = useState<LoginSession[] | null>(null);
  const displaySessions = sessions ?? cached ?? [];
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");

  const filteredSessions = useMemo(() => {
    const rows = displaySessions.filter((session) =>
      matchesTableSearch(search, [
        session.user.firstName,
        session.user.username,
        session.user.role,
        formatDateTime(session.loginAt),
        session.loginAt,
        formatDateTime(session.logoutAt),
        session.logoutAt,
        session.ipAddress,
      ]),
    );
    return sortRowsByOrder(rows, tableOrder, (session) => rowTime(session.loginAt));
  }, [displaySessions, search, tableOrder]);

  const pdfColumns = [
    { header: "User", cell: (s: LoginSession) => s.user.firstName },
    { header: "Username", cell: (s: LoginSession) => s.user.username },
    { header: "Role", cell: (s: LoginSession) => activityRoleLabel(s.user.role) },
    { header: "Login", cell: (s: LoginSession) => formatDateTime(s.loginAt) },
    {
      header: "Logout",
      cell: (s: LoginSession) => (s.logoutAt ? formatDateTime(s.logoutAt) : "Signed in"),
    },
    { header: "IP Address", cell: (s: LoginSession) => s.ipAddress ?? "—" },
  ];

  useEffect(() => {
    if (cached && isPageCacheFresh("admin:login-history")) return;
    setLoading(true);
    fetch("/api/login-history")
      .then(async (r) => {
        if (r.ok) {
          const data: LoginSession[] = await r.json();
          writePageCache("admin:login-history", data);
          setSessions(data);
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Login History</h1>
        <p className="page-subtitle">Admin-only: track when users log in and out of the CRM</p>
      </div>

      <div>
        <TableToolbar
          title="Login History"
          pdfColumns={pdfColumns}
          pdfRows={filteredSessions}
          extra={<TableOrderSelect value={tableOrder} onChange={setTableOrder} />}
          pdfLandscape
          searchValue={search}
          onSearchChange={setSearch}
        />
        <Card className="overflow-hidden rounded-none border-x border-b border-t-0 shadow-none">
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader>
                <TableRow className="table-header-brand">
                  <TableHead className="whitespace-nowrap">User</TableHead>
                  <TableHead className="whitespace-nowrap">Username</TableHead>
                  <TableHead className="whitespace-nowrap">Role</TableHead>
                  <TableHead className="whitespace-nowrap">Login</TableHead>
                  <TableHead className="whitespace-nowrap">Logout</TableHead>
                  <TableHead className="whitespace-nowrap">IP Address</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && displaySessions.length === 0 ? (
                  <InlineTableLoader colSpan={6} message="Loading login history..." />
                ) : (
                  filteredSessions.map((session) => (
                    <TableRow key={session.id}>
                      <TableCell className={`whitespace-nowrap ${tableNameClassName}`}>
                        {session.user.firstName}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{session.user.username}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <span className={rolePillClass(session.user.role)}>
                          {activityRoleLabel(session.user.role)}
                        </span>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{formatDateTime(session.loginAt)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {session.logoutAt ? (
                          formatDateTime(session.logoutAt)
                        ) : (
                          <span className="table-meta bg-[#dcfce7] text-[#166534]">Signed in</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{session.ipAddress ?? "—"}</TableCell>
                    </TableRow>
                  ))
                )}
                {!(loading && displaySessions.length === 0) && filteredSessions.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                      {displaySessions.length === 0
                        ? "No login sessions recorded yet."
                        : "No sessions match your search."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
