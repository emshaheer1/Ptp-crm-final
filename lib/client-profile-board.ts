import {
  BookkeepingRecordStatus,
  PayrollStatus,
  Role,
  TaxDeadlineStatus,
  TaskStatus,
} from "@prisma/client";
import { bookkeepingScheduleLabel } from "@/lib/bookkeeping-records";
import { parseFlexibleDate } from "@/lib/due-dates";
import { deadlineStatusFromDueDate } from "@/lib/firm-deadlines";
import { getClientServiceScope, namedOrOwnedWhere } from "@/lib/diza-client-scope";
import { payScheduleLabel } from "@/lib/payroll";
import { prisma } from "@/lib/prisma";
import { salesTaxScheduleLabel } from "@/lib/sales-tax";
import { formatDate } from "@/lib/utils";

export type ClientActivityItem = {
  id: string;
  userName: string;
  userEmail: string;
  userRole: Role;
  action: string;
  module: string;
  description: string;
  entityLabel: string | null;
  createdAt: string;
};

export type ClientDocumentItem = {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedByName: string;
  createdAt: string;
};

export type ClientNoteItem = {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: Role;
  createdAt: string;
};

export type ClientDeadlineStatus = "Overdue" | "Due soon" | "Upcoming" | "Filed";

export type ClientDeadlineItem = {
  id: string;
  kind: string;
  detail: string;
  status: ClientDeadlineStatus;
  dueLabel: string;
  href: string | null;
};

export type ClientTaskItem = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  dueLabel: string;
  assigneeName: string;
  assigneeRole: Role;
  assignedByName: string;
  assignedByRole: Role;
};

function deadlineStatus(due: Date, filed: boolean): ClientDeadlineStatus {
  if (filed) return "Filed";
  return deadlineStatusFromDueDate(due);
}

function deadlineRank(status: ClientDeadlineStatus) {
  if (status === "Overdue") return 0;
  if (status === "Due soon") return 1;
  if (status === "Upcoming") return 2;
  return 3;
}

export async function getClientProfileBoard(client: {
  id: string;
  name: string;
  companyName: string;
}) {
  const scope = await getClientServiceScope(client.id);
  const owned = scope ? namedOrOwnedWhere(scope) : { clientId: client.id };
  const clientIds = scope?.clientIds ?? [client.id];

  const [
    bookkeepingRecords,
    salesTaxRecords,
    payroll,
    payrollTax,
    activity,
    documents,
    notes,
    bookkeepingEntries,
    taxDeadlines,
    annualReports,
    tasks,
  ] = await Promise.all([
    prisma.bookkeepingRecord.findMany({
      where: owned,
      select: {
        id: true,
        status: true,
        schedule: true,
        description: true,
        dueDate: true,
      },
    }),
    prisma.salesTaxRecord.findMany({
      where: owned,
      select: {
        id: true,
        schedule: true,
        dueDate: true,
      },
    }),
    prisma.payrollRecord.findMany({
      where: { clientId: { in: clientIds } },
      select: {
        id: true,
        status: true,
        paySchedule: true,
        description: true,
        dueDate: true,
      },
    }),
    prisma.payrollTaxRecord.findMany({
      where: { clientId: { in: clientIds } },
      select: {
        id: true,
        status: true,
        paySchedule: true,
        description: true,
        dueDate: true,
      },
    }),
    prisma.activityLog.findMany({
      where: {
        userRole: { in: [Role.ADMIN, Role.MANAGER, Role.EMPLOYEE] },
        OR: [
          { entityPath: { contains: `/clients/${client.id}` } },
          { entityId: client.id },
          ...(client.name.trim()
            ? [{ description: { contains: `"${client.name.trim()}"`, mode: "insensitive" as const } }]
            : []),
          ...(client.companyName.trim() &&
          client.companyName.trim().toLowerCase() !== client.name.trim().toLowerCase()
            ? [
                {
                  description: {
                    contains: `"${client.companyName.trim()}"`,
                    mode: "insensitive" as const,
                  },
                },
              ]
            : []),
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        userName: true,
        userEmail: true,
        userRole: true,
        action: true,
        module: true,
        description: true,
        entityLabel: true,
        createdAt: true,
      },
    }),
    prisma.clientDocument.findMany({
      where: { clientId: client.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fileName: true,
        sizeBytes: true,
        uploadedByName: true,
        createdAt: true,
      },
    }),
    prisma.clientNote.findMany({
      where: { clientId: client.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        body: true,
        authorId: true,
        authorName: true,
        authorRole: true,
        createdAt: true,
      },
    }),
    prisma.bookkeepingEntry.findMany({
      where: { clientId: { in: clientIds }, dueDate: { not: null } },
      select: { id: true, period: true, dueDate: true },
    }),
    prisma.taxDeadline.findMany({
      where: { clientId: client.id },
      select: { id: true, taxType: true, dueDate: true, status: true, notes: true },
    }),
    prisma.annualReportTrackerRecord.findMany({
      where: {
        OR: [
          { clientId: client.id },
          ...(client.companyName.trim()
            ? [
                {
                  AND: [
                    { clientId: null },
                    {
                      companyName: {
                        equals: client.companyName.trim(),
                        mode: "insensitive" as const,
                      },
                    },
                  ],
                },
              ]
            : []),
        ],
      },
      select: { id: true, state: true, dueDate: true },
    }),
    prisma.task.findMany({
      where: { clientId: client.id },
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        dueDate: true,
        assignee: { select: { firstName: true, role: true } },
        createdBy: { select: { firstName: true, role: true } },
      },
    }),
  ]);

  const deadlines: Array<ClientDeadlineItem & { dueTime: number }> = [];
  const serviceHref = (path: string) => `/clients/${client.id}/${path}`;

  for (const row of bookkeepingRecords) {
    if (!row.dueDate) continue;
    deadlines.push({
      id: `bookkeeping:${row.id}`,
      kind: "Bookkeeping",
      detail: [bookkeepingScheduleLabel(row.schedule), row.description?.trim()]
        .filter(Boolean)
        .join(" · "),
      status: deadlineStatus(row.dueDate, row.status === BookkeepingRecordStatus.COMPLETED),
      dueLabel: formatDate(row.dueDate),
      dueTime: row.dueDate.getTime(),
      href: serviceHref("bookkeeping"),
    });
  }
  for (const row of bookkeepingEntries) {
    if (!row.dueDate) continue;
    deadlines.push({
      id: `bookkeeping-entry:${row.id}`,
      kind: "Bookkeeping",
      detail: row.period,
      status: deadlineStatus(row.dueDate, false),
      dueLabel: formatDate(row.dueDate),
      dueTime: row.dueDate.getTime(),
      href: serviceHref("bookkeeping"),
    });
  }
  for (const row of salesTaxRecords) {
    if (!row.dueDate) continue;
    deadlines.push({
      id: `sales-tax:${row.id}`,
      kind: "Sales Tax",
      detail: salesTaxScheduleLabel(row.schedule),
      status: deadlineStatus(row.dueDate, false),
      dueLabel: formatDate(row.dueDate),
      dueTime: row.dueDate.getTime(),
      href: serviceHref("sales-tax"),
    });
  }
  for (const row of payroll) {
    if (!row.dueDate) continue;
    deadlines.push({
      id: `payroll:${row.id}`,
      kind: "Payroll",
      detail: [payScheduleLabel(row.paySchedule), row.description?.trim()].filter(Boolean).join(" · "),
      status: deadlineStatus(row.dueDate, row.status === PayrollStatus.FILED),
      dueLabel: formatDate(row.dueDate),
      dueTime: row.dueDate.getTime(),
      href: serviceHref("payroll"),
    });
  }
  for (const row of payrollTax) {
    if (!row.dueDate) continue;
    deadlines.push({
      id: `payroll-tax:${row.id}`,
      kind: "Payroll Tax",
      detail: [payScheduleLabel(row.paySchedule), row.description?.trim()].filter(Boolean).join(" · "),
      status: deadlineStatus(row.dueDate, row.status === PayrollStatus.FILED),
      dueLabel: formatDate(row.dueDate),
      dueTime: row.dueDate.getTime(),
      href: serviceHref("payroll-tax"),
    });
  }
  for (const row of taxDeadlines) {
    deadlines.push({
      id: `tax-deadline:${row.id}`,
      kind: "Tax Deadline",
      detail: [row.taxType, row.notes?.trim()].filter(Boolean).join(" · "),
      status: deadlineStatus(row.dueDate, row.status === TaxDeadlineStatus.FILED),
      dueLabel: formatDate(row.dueDate),
      dueTime: row.dueDate.getTime(),
      href: null,
    });
  }
  for (const row of annualReports) {
    const due = parseFlexibleDate(row.dueDate);
    if (!due) continue;
    deadlines.push({
      id: `annual-report:${row.id}`,
      kind: "Annual Report",
      detail: row.state.trim() || "Annual report",
      status: deadlineStatus(due, false),
      dueLabel: formatDate(due),
      dueTime: due.getTime(),
      href: "/workflow/annual-report-tracker",
    });
  }
  deadlines.sort((a, b) => {
    const rank = deadlineRank(a.status) - deadlineRank(b.status);
    if (rank !== 0) return rank;
    return a.dueTime - b.dueTime;
  });
  const clientDeadlines: ClientDeadlineItem[] = deadlines.map(({ dueTime: _dueTime, ...item }) => item);

  const clientTasks: ClientTaskItem[] = [...tasks]
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === TaskStatus.PENDING ? -1 : 1;
      const aDue = a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const bDue = b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return aDue - bDue;
    })
    .map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description?.trim() ?? "",
      status: task.status,
      dueLabel: task.dueDate ? formatDate(task.dueDate) : "No due date",
      assigneeName: task.assignee.firstName,
      assigneeRole: task.assignee.role,
      assignedByName: task.createdBy.firstName,
      assignedByRole: task.createdBy.role,
    }));

  return {
    activity: activity.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })) satisfies ClientActivityItem[],
    documents: documents.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })) satisfies ClientDocumentItem[],
    notes: notes.map((item) => ({
      ...item,
      createdAt: item.createdAt.toISOString(),
    })) satisfies ClientNoteItem[],
    deadlines: clientDeadlines,
    tasks: clientTasks,
  };
}
