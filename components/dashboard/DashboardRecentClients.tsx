"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Users } from "lucide-react";
import { ClientCategory } from "@prisma/client";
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
import { ClientStatusDot } from "@/components/clients/ClientStatusDot";
import {
  CLIENT_CATEGORY_LABELS,
  clientCategoryClassName,
} from "@/lib/client-categories";
import {
  displayOrDash,
  formatTableEmail,
  formatTableName,
  formatTablePhone,
} from "@/lib/display-text";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { TableOrderSelect } from "@/components/ui/table-order-select";
import { rowTime, sortRowsByOrder, type TableOrder } from "@/lib/table-order";

type RecentClient = {
  id: string;
  name: string;
  companyName?: string;
  email: string | null;
  phone: string | null;
  status: string;
  category: ClientCategory;
  updatedAt?: string;
};

export function DashboardRecentClients({ clients }: { clients: RecentClient[] }) {
  const [tableOrder, setTableOrder] = useState<TableOrder>("datewise");
  const orderedClients = useMemo(
    () => sortRowsByOrder(clients, tableOrder, (client) => rowTime(client.updatedAt)),
    [clients, tableOrder],
  );

  return (
    <Card className="dashboard-recent-clients panel-card overflow-hidden shadow-none">
      <div className="table-toolbar-wrap">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-[13px] font-semibold text-ink">Recent Clients</h2>
          <div className="flex flex-wrap items-center gap-2">
            <TableOrderSelect value={tableOrder} onChange={setTableOrder} />
            <Link
              href="/clients"
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[12.5px] font-medium text-[#1b5c40] hover:underline"
            >
              View all
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
      <CardContent className="p-0">
        {orderedClients.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <Users className="mb-3 h-7 w-7 text-muted-foreground/50" />
            <p className="text-sm font-medium text-ink">No clients yet</p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              New and recently updated clients will appear here.
            </p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="table-header-brand">
                <TableHead>Client name</TableHead>
                <TableHead>Company</TableHead>
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead className="hidden lg:table-cell">Phone</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="whitespace-nowrap">View details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orderedClients.map((client) => {
                const name = formatTableName(client.name);
                const company = client.companyName
                  ? formatTableName(client.companyName)
                  : "";
                const href = `/clients/${client.id}`;

                return (
                  <TableRow key={client.id}>
                    <TableCell className="min-w-[160px] max-w-[240px]">
                      <Link
                        href={href}
                        prefetch
                        onClick={() => notifyNavigationStart(href)}
                        className={`block truncate ${tableNameClassName}`}
                      >
                        {displayOrDash(name)}
                      </Link>
                    </TableCell>
                    <TableCell className={`max-w-[200px] truncate ${tableNameClassName}`}>
                      {displayOrDash(company)}
                    </TableCell>
                    <TableCell className="hidden max-w-[220px] truncate text-[#475467] md:table-cell">
                      {displayOrDash(formatTableEmail(client.email))}
                    </TableCell>
                    <TableCell className="hidden whitespace-nowrap text-[#475467] lg:table-cell">
                      {displayOrDash(formatTablePhone(client.phone))}
                    </TableCell>
                    <TableCell>
                      <span className={`${clientCategoryClassName(client.category)} table-meta`}>
                        {CLIENT_CATEGORY_LABELS[client.category] ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <ClientStatusDot status={client.status} className="table-meta" />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Link
                        href={href}
                        prefetch
                        onClick={() => notifyNavigationStart(href)}
                        className="table-meta inline-flex items-center gap-1 font-medium text-[#1b5c40] hover:underline"
                      >
                        View details
                        <ArrowRight className="h-3 w-3 -rotate-45" />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
