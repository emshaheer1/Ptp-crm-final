"use client";

import Link from "next/link";
import { ArrowUpRight, CalendarOff } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusCell } from "@/components/ui/status-cell";
import { formatDate } from "@/lib/utils";
import { notifyNavigationStart } from "@/lib/navigation-events";
import type { FirmDeadlineStatus } from "@/lib/firm-deadlines";

export type DashboardUpcomingDeadline = {
  id: string;
  kindLabel: string;
  clientName: string;
  details: string;
  dueDate: string;
  status: FirmDeadlineStatus;
  href: string;
};

export function DashboardUpcomingDeadlines({
  deadlines,
}: {
  deadlines: DashboardUpcomingDeadline[];
}) {
  return (
    <Card className="panel-card overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <CardTitle className="text-base">Upcoming Deadlines</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {deadlines.length > 0
              ? `${deadlines.length} pending`
              : "From notifications and the Deadlines page"}
          </p>
        </div>
        <Link
          href="/workflow/deadlines"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium leading-none text-primary hover:underline"
        >
          View all
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        {deadlines.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <CalendarOff className="mb-3 h-7 w-7 text-muted-foreground/50" />
            <p className="text-sm font-medium text-ink">No upcoming deadlines</p>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Items from notifications and upcoming deadlines will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {deadlines.map((deadline) => (
              <li key={deadline.id}>
                <Link
                  href={deadline.href}
                  prefetch
                  onClick={() => notifyNavigationStart(deadline.href)}
                  className="flex items-start justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-canvas-soft sm:px-5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium leading-snug text-ink">
                      {deadline.clientName}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] leading-snug text-body">
                      {deadline.kindLabel}
                      {deadline.details ? ` · ${deadline.details}` : ""}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[11px] tabular-nums text-ink">
                      {formatDate(deadline.dueDate)}
                    </p>
                    <div className="mt-1">
                      <StatusCell value={deadline.status} />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
