import { workStatusBySourceKeys } from "@/lib/deadline-work";
import type { DeadlineWorkStatusLabel } from "@/lib/deadline-work-shared";
import { bookkeepingScheduleLabel } from "@/lib/bookkeeping-records";
import {
  daysUntilDue,
  dueCalendarDate,
  parseFlexibleDate,
} from "@/lib/due-dates";
import { payScheduleLabel } from "@/lib/payroll";
import { prisma } from "@/lib/prisma";
import { salesTaxScheduleLabel } from "@/lib/sales-tax";

export const FIRM_DEADLINE_KINDS = [
  "bookkeeping",
  "sales-tax",
  "payroll",
  "payroll-tax",
  "tax-deadline",
  "annual-report",
  "task",
] as const;

export type FirmDeadlineKind = (typeof FIRM_DEADLINE_KINDS)[number];

export const FIRM_DEADLINE_KIND_LABELS: Record<FirmDeadlineKind, string> = {
  bookkeeping: "Bookkeeping",
  "sales-tax": "Sales Tax",
  payroll: "Payroll",
  "payroll-tax": "Payroll Tax",
  "tax-deadline": "Tax Deadline",
  "annual-report": "Annual Report",
  task: "Task",
};

export const FIRM_DEADLINE_DUE_SOON_DAYS = 3;

export const FIRM_DEADLINE_STATUSES = [
  "Upcoming",
  "Due soon",
  "Overdue",
] as const;

export type FirmDeadlineStatus = (typeof FIRM_DEADLINE_STATUSES)[number];

export type FirmDeadline = {
  id: string;
  kind: FirmDeadlineKind;
  kindLabel: string;
  clientId: string | null;
  clientName: string;
  details: string;
  dueDate: string;
  status: FirmDeadlineStatus;
  workStatus: DeadlineWorkStatusLabel;
  href: string;
};

function yearBounds(year: number) {
  return {
    gte: new Date(Date.UTC(year, 0, 1)),
    lt: new Date(Date.UTC(year + 1, 0, 1)),
  };
}

function toIsoDay(dueDate: Date) {
  const day = dueCalendarDate(dueDate);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

export function deadlineStatusFromDueDate(dueDate: Date): FirmDeadlineStatus {
  const days = daysUntilDue(dueDate);
  if (days < 0) return "Overdue";
  if (days <= FIRM_DEADLINE_DUE_SOON_DAYS) return "Due soon";
  return "Upcoming";
}

function row(
  input: Omit<FirmDeadline, "kindLabel" | "dueDate" | "status" | "workStatus"> & {
    dueDate: Date;
  },
): Omit<FirmDeadline, "workStatus"> {
  return {
    id: input.id,
    kind: input.kind,
    kindLabel: FIRM_DEADLINE_KIND_LABELS[input.kind],
    clientId: input.clientId,
    clientName: input.clientName,
    details: input.details,
    dueDate: toIsoDay(input.dueDate),
    status: deadlineStatusFromDueDate(input.dueDate),
    href: input.href,
  };
}

export async function getFirmDeadlines(year: number): Promise<FirmDeadline[]> {
  const dueDate = yearBounds(year);
  const [
    bookkeepingRecords,
    bookkeepingEntries,
    salesTaxRecords,
    payrollRecords,
    payrollTaxRecords,
    taxDeadlines,
    tasks,
    annualReports,
  ] = await Promise.all([
    prisma.bookkeepingRecord.findMany({
      where: { dueDate },
      select: {
        id: true,
        clientId: true,
        clientName: true,
        schedule: true,
        description: true,
        dueDate: true,
        client: { select: { name: true } },
      },
    }),
    prisma.bookkeepingEntry.findMany({
      where: { dueDate },
      select: {
        id: true,
        clientId: true,
        period: true,
        dueDate: true,
        client: { select: { name: true } },
      },
    }),
    prisma.salesTaxRecord.findMany({
      where: { dueDate },
      select: {
        id: true,
        clientId: true,
        clientName: true,
        schedule: true,
        dueDate: true,
        client: { select: { name: true } },
      },
    }),
    prisma.payrollRecord.findMany({
      where: { dueDate },
      select: {
        id: true,
        clientId: true,
        paySchedule: true,
        description: true,
        dueDate: true,
        client: { select: { name: true } },
      },
    }),
    prisma.payrollTaxRecord.findMany({
      where: { dueDate },
      select: {
        id: true,
        clientId: true,
        paySchedule: true,
        description: true,
        dueDate: true,
        client: { select: { name: true } },
      },
    }),
    prisma.taxDeadline.findMany({
      where: { dueDate },
      select: {
        id: true,
        clientId: true,
        taxType: true,
        dueDate: true,
        client: { select: { name: true } },
      },
    }),
    prisma.task.findMany({
      where: { dueDate },
      select: {
        id: true,
        title: true,
        clientId: true,
        dueDate: true,
        client: { select: { name: true } },
        assignee: { select: { firstName: true } },
      },
    }),
    prisma.annualReportTrackerRecord.findMany({
      select: {
        id: true,
        clientId: true,
        companyName: true,
        dueDate: true,
        state: true,
        client: { select: { name: true } },
      },
    }),
  ]);

  const items: Omit<FirmDeadline, "workStatus">[] = [];

  for (const record of bookkeepingRecords) {
    if (!record.dueDate || !record.clientId || !record.client) continue;
    const name = record.client.name;
    items.push(
      row({
        id: `bookkeeping-record:${record.id}`,
        kind: "bookkeeping",
        clientId: record.clientId,
        clientName: name,
        details: [bookkeepingScheduleLabel(record.schedule), record.description]
          .filter(Boolean)
          .join(" · "),
        dueDate: record.dueDate,
        href: `/clients/${record.clientId}/bookkeeping`,
      }),
    );
  }

  for (const entry of bookkeepingEntries) {
    if (!entry.dueDate) continue;
    items.push(
      row({
        id: `bookkeeping-entry:${entry.id}`,
        kind: "bookkeeping",
        clientId: entry.clientId,
        clientName: entry.client.name,
        details: entry.period,
        dueDate: entry.dueDate,
        href: `/clients/${entry.clientId}/bookkeeping`,
      }),
    );
  }

  for (const record of salesTaxRecords) {
    if (!record.dueDate || !record.clientId || !record.client) continue;
    items.push(
      row({
        id: `sales-tax:${record.id}`,
        kind: "sales-tax",
        clientId: record.clientId,
        clientName: record.client.name,
        details: salesTaxScheduleLabel(record.schedule),
        dueDate: record.dueDate,
        href: `/clients/${record.clientId}/sales-tax`,
      }),
    );
  }

  for (const record of payrollRecords) {
    if (!record.dueDate) continue;
    items.push(
      row({
        id: `payroll:${record.id}`,
        kind: "payroll",
        clientId: record.clientId,
        clientName: record.client.name,
        details: [payScheduleLabel(record.paySchedule), record.description]
          .filter(Boolean)
          .join(" · "),
        dueDate: record.dueDate,
        href: `/clients/${record.clientId}/payroll`,
      }),
    );
  }

  for (const record of payrollTaxRecords) {
    if (!record.dueDate) continue;
    items.push(
      row({
        id: `payroll-tax:${record.id}`,
        kind: "payroll-tax",
        clientId: record.clientId,
        clientName: record.client.name,
        details: [payScheduleLabel(record.paySchedule), record.description]
          .filter(Boolean)
          .join(" · "),
        dueDate: record.dueDate,
        href: `/clients/${record.clientId}/payroll-tax`,
      }),
    );
  }

  for (const deadline of taxDeadlines) {
    items.push(
      row({
        id: `tax-deadline:${deadline.id}`,
        kind: "tax-deadline",
        clientId: deadline.clientId,
        clientName: deadline.client.name,
        details: deadline.taxType,
        dueDate: deadline.dueDate,
        href: `/clients/${deadline.clientId}`,
      }),
    );
  }

  for (const task of tasks) {
    if (!task.dueDate) continue;
    items.push(
      row({
        id: `task:${task.id}`,
        kind: "task",
        clientId: task.clientId,
        clientName: task.client?.name ?? "—",
        details: [task.title, task.assignee.firstName].filter(Boolean).join(" · "),
        dueDate: task.dueDate,
        href: "/tasks",
      }),
    );
  }

  for (const record of annualReports) {
    const parsed = parseFlexibleDate(record.dueDate);
    if (!parsed || dueCalendarDate(parsed).getFullYear() !== year) continue;
    const name = record.client?.name || record.companyName.trim() || "Annual report";
    items.push(
      row({
        id: `annual-report:${record.id}`,
        kind: "annual-report",
        clientId: record.clientId,
        clientName: name,
        details: record.state || "Annual report",
        dueDate: parsed,
        href: record.clientId
          ? `/clients/${record.clientId}`
          : "/workflow/annual-report-tracker",
      }),
    );
  }

  items.sort((a, b) => {
    const dateCompare = a.dueDate.localeCompare(b.dueDate);
    if (dateCompare !== 0) return dateCompare;
    return a.clientName.localeCompare(b.clientName);
  });

  const work = await workStatusBySourceKeys(items.map((item) => item.id));
  return items.map((item) => ({
    ...item,
    workStatus: work.get(item.id) ?? "Pending",
  }));
}
