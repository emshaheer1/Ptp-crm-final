import { ClientCategory, ClientStatus, Role, TaskStatus } from "@prisma/client";
import { format, startOfMonth, subMonths } from "date-fns";
import { dueCalendarDate, parseFlexibleDate, todayCalendarDate } from "@/lib/due-dates";
import {
  deadlineStatusFromDueDate,
  FIRM_DEADLINE_KIND_LABELS,
  getFirmDeadlines,
  type FirmDeadline,
} from "@/lib/firm-deadlines";
import { getDeadlineNotificationHref } from "@/lib/notification-routes";
import { listPageNotifications } from "@/lib/page-notifications";
import { canViewActivityLog } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { clientListSelect } from "@/lib/clients-data";
import { normalizeUsState } from "@/lib/us-address";
import { zonedDateParts } from "@/lib/timezone";
import {
  DEADLINE_YEARS,
  DEFAULT_DEADLINE_YEAR,
  type DeadlineYear,
} from "@/lib/workflow-years";

function isoDay(dueDate: Date) {
  const day = dueCalendarDate(dueDate);
  const month = String(day.getMonth() + 1).padStart(2, "0");
  const date = String(day.getDate()).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${date}`;
}

function kindLabelFromSourceKey(sourceKey: string) {
  const kind = sourceKey.slice(0, sourceKey.indexOf(":"));
  if (kind === "bookkeeping-record" || kind === "bookkeeping-entry") {
    return FIRM_DEADLINE_KIND_LABELS.bookkeeping;
  }
  if (kind === "sales-tax") return FIRM_DEADLINE_KIND_LABELS["sales-tax"];
  if (kind === "payroll") return FIRM_DEADLINE_KIND_LABELS.payroll;
  if (kind === "payroll-tax") return FIRM_DEADLINE_KIND_LABELS["payroll-tax"];
  if (kind === "tax-deadline") return FIRM_DEADLINE_KIND_LABELS["tax-deadline"];
  if (kind === "annual-report") return FIRM_DEADLINE_KIND_LABELS["annual-report"];
  if (kind === "task") return FIRM_DEADLINE_KIND_LABELS.task;
  if (kind === "budget") return "Budget";
  if (kind === "marketing-budget") return "Marketing budget";
  return "Deadline";
}

function dueDateFromNotificationMessage(message: string) {
  const match = message.match(/(?:due|renews)\s+(.+)$/i);
  if (!match) return null;
  const parsed = parseFlexibleDate(match[1].trim());
  return parsed ? isoDay(parsed) : null;
}

function upcomingFromNotification(row: {
  type: string;
  title: string;
  message: string;
  sourceKey: string;
  pagePath?: string | null;
  notifyClientId?: string | null;
  taxDeadline?: { clientId: string } | null;
  bookkeepingEntry?: { clientId: string } | null;
  salesTaxRecord?: { clientId: string | null } | null;
  payrollRecord?: { clientId: string } | null;
  payrollTaxRecord?: { clientId: string } | null;
}): Pick<
  FirmDeadline,
  "id" | "kindLabel" | "clientName" | "details" | "dueDate" | "status" | "href"
> {
  const dueDate = dueDateFromNotificationMessage(row.message);
  const parsed = dueDate ? parseFlexibleDate(dueDate) : null;
  const dash = row.message.indexOf(" — ");
  const clientName = dash > 0 ? row.message.slice(0, dash) : row.title;
  const details = dash > 0 ? row.message.slice(dash + 3) : row.message;
  return {
    id: row.sourceKey,
    kindLabel: kindLabelFromSourceKey(row.sourceKey),
    clientName,
    details,
    dueDate: dueDate ?? "",
    status: parsed ? deadlineStatusFromDueDate(parsed) : "Upcoming",
    href: getDeadlineNotificationHref(row) ?? row.pagePath ?? "/workflow/deadlines",
  };
}

function dashboardDeadlineYear(): DeadlineYear {
  const year = zonedDateParts().year;
  return (DEADLINE_YEARS as readonly number[]).includes(year)
    ? (year as DeadlineYear)
    : DEFAULT_DEADLINE_YEAR;
}

export const DASHBOARD_RECENT_ACTIVITY_LIMIT = 4;

const RECENT_CLIENT_PLACEHOLDER_NAMES = new Set(["sf ss"]);

function recentClientWhere(category: ClientCategory) {
  return {
    category,
    AND: [
      { email: { not: null } },
      { email: { not: "" } },
      { phone: { not: null } },
      { phone: { not: "" } },
    ],
  };
}

function isCompleteRecentClient(client: {
  name: string;
  email: string | null;
  phone: string | null;
}) {
  const name = client.name.replace(/\s+/g, " ").trim().toLowerCase();
  const email = String(client.email ?? "").trim();
  const phone = String(client.phone ?? "").trim();
  return Boolean(email && phone && email.includes("@") && !RECENT_CLIENT_PLACEHOLDER_NAMES.has(name));
}

function pickRecentClients<T extends { name: string; email: string | null; phone: string | null }>(
  rows: T[],
  count: number,
) {
  return rows.filter(isCompleteRecentClient).slice(0, count);
}

export async function getDashboardOverviewData(input: {
  userId: string;
  role: Role;
  firstName: string;
}) {
  const isEmployee = input.role === Role.EMPLOYEE;
  const canSeeActivityLog = canViewActivityLog(input);

  let dismissed: Array<{ taxDeadlineId: string | null; taskId: string | null }> = [];
  try {
    dismissed = await prisma.notification.findMany({
      where: {
        userId: input.userId,
        cleared: true,
        OR: [{ taxDeadlineId: { not: null } }, { taskId: { not: null } }],
      },
      select: { taxDeadlineId: true, taskId: true },
    });
  } catch (error) {
    console.error("Dashboard dismissed notifications failed:", error);
  }

  const hiddenTaskIds = [
    ...new Set(
      dismissed.map((row) => row.taskId).filter((id): id is string => Boolean(id)),
    ),
  ];

  const recentClientSelect = { ...clientListSelect, updatedAt: true };
  const taskWhere = {
    ...(isEmployee ? { assigneeId: input.userId } : {}),
    ...(hiddenTaskIds.length > 0 ? { id: { notIn: hiddenTaskIds } } : {}),
  };
  const monthStart = startOfMonth(subMonths(new Date(), 5));

  const [
    tasks,
    individualClients,
    businessClients,
    dizaClients,
    clientCategoryGroups,
    clientStatusGroups,
    clientStatusCategoryGroups,
    taskStatusGroups,
    firmDeadlines,
    clientLocations,
    recentActivityRows,
    workHistoryRows,
    recentWorkHistoryRows,
    pageNotifications,
  ] = await Promise.all([
      prisma.task.findMany({
        where: taskWhere,
        include: { client: { select: { name: true } } },
        orderBy: { dueDate: "asc" },
        take: 5,
      }),
      prisma.client.findMany({
        where: recentClientWhere(ClientCategory.INDIVIDUAL),
        select: recentClientSelect,
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
      prisma.client.findMany({
        where: recentClientWhere(ClientCategory.BUSINESS),
        select: recentClientSelect,
        orderBy: { updatedAt: "desc" },
        take: 20,
      }),
      prisma.client.findMany({
        where: recentClientWhere(ClientCategory.DIZA),
        select: recentClientSelect,
        orderBy: { updatedAt: "desc" },
        take: 10,
      }),
      prisma.client.groupBy({
        by: ["category"],
        _count: { _all: true },
      }),
      prisma.client.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.client.groupBy({
        by: ["status", "category"],
        _count: { _all: true },
      }),
      prisma.task.groupBy({
        by: ["status"],
        where: taskWhere,
        _count: { _all: true },
      }),
      getFirmDeadlines(dashboardDeadlineYear()),
      prisma.client.findMany({
        select: { name: true, companyName: true, addressState: true },
        orderBy: { name: "asc" },
      }),
      canSeeActivityLog
        ? prisma.activityLog.findMany({
            orderBy: { createdAt: "desc" },
            take: DASHBOARD_RECENT_ACTIVITY_LIMIT,
            select: {
              id: true,
              userName: true,
              userEmail: true,
              action: true,
              module: true,
              description: true,
              entityId: true,
              entityLabel: true,
              entityPath: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
      isEmployee
        ? prisma.workHistoryEntry.findMany({
            where: { userId: input.userId, createdAt: { gte: monthStart } },
            select: { createdAt: true },
          })
        : Promise.resolve([]),
      isEmployee
        ? prisma.workHistoryEntry.findMany({
            where: { userId: input.userId },
            orderBy: { createdAt: "desc" },
            take: 3,
            select: {
              id: true,
              actionType: true,
              actionDescription: true,
              entityName: true,
              entityPath: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
      listPageNotifications(input.userId).catch((error) => {
        console.error("Dashboard notifications failed:", error);
        return [] as Awaited<ReturnType<typeof listPageNotifications>>;
      }),
    ]);

  const clients = [
    ...pickRecentClients(individualClients, 2),
    ...pickRecentClients(businessClients, 2),
    ...pickRecentClients(dizaClients, 2),
  ]
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
    .map((client) => ({
      ...client,
      updatedAt: client.updatedAt.toISOString(),
    }));

  const notifiedKeys = new Set(
    pageNotifications
      .map((row) => row.sourceKey)
      .filter((key): key is string => Boolean(key)),
  );
  const upcomingDeadlines: Array<
    Pick<
      FirmDeadline,
      "id" | "kindLabel" | "clientName" | "details" | "dueDate" | "status" | "href"
    >
  > = firmDeadlines
    .filter((item) => item.workStatus !== "Completed" && item.kind !== "task")
    .filter((item) => item.status === "Upcoming" || notifiedKeys.has(item.id))
    .map(({ id, kindLabel, clientName, details, dueDate, status, href }) => ({
      id,
      kindLabel,
      clientName,
      details,
      dueDate,
      status,
      href,
    }));
  const seenDeadlineIds = new Set(upcomingDeadlines.map((item) => item.id));
  for (const row of pageNotifications) {
    if (!row.sourceKey || seenDeadlineIds.has(row.sourceKey)) continue;
    if (
      row.type === "PTO_DENIED" ||
      row.type === "TASK_DUE" ||
      row.sourceKey.startsWith("task:") ||
      row.workStatus === "Completed"
    ) {
      continue;
    }
    const extra = upcomingFromNotification({
      type: row.type,
      title: row.title,
      message: row.message,
      sourceKey: row.sourceKey,
      pagePath: row.pagePath,
      notifyClientId: row.notifyClientId,
      taxDeadline: row.taxDeadline,
      bookkeepingEntry: row.bookkeepingEntry,
      salesTaxRecord: row.salesTaxRecord,
      payrollRecord: row.payrollRecord,
      payrollTaxRecord: row.payrollTaxRecord,
    });
    upcomingDeadlines.push(extra);
    seenDeadlineIds.add(extra.id);
  }
  upcomingDeadlines.sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.clientName.localeCompare(b.clientName),
  );
  upcomingDeadlines.splice(6);

  const pendingTasks = tasks.filter((task) => task.status === TaskStatus.PENDING).length;
  const today = todayCalendarDate();
  const pendingFirmDeadlines = firmDeadlines.filter(
    (item) => item.workStatus !== "Completed",
  );
  const deadlineCount = pendingFirmDeadlines.filter((item) => {
    if (item.status === "Overdue") return false;
    const due = parseFlexibleDate(item.dueDate);
    if (!due) return false;
    const day = dueCalendarDate(due);
    return (
      day.getFullYear() === today.getFullYear() &&
      day.getMonth() === today.getMonth()
    );
  }).length;
  const dueSoon = pendingFirmDeadlines.filter(
    (item) => item.status === "Due soon" || item.status === "Overdue",
  ).length;

  const clientsByCategory = {
    BUSINESS: 0,
    INDIVIDUAL: 0,
    DIZA: 0,
  };
  for (const row of clientCategoryGroups) {
    if (row.category === ClientCategory.BUSINESS) clientsByCategory.BUSINESS = row._count._all;
    else if (row.category === ClientCategory.INDIVIDUAL) clientsByCategory.INDIVIDUAL = row._count._all;
    else if (row.category === ClientCategory.DIZA) clientsByCategory.DIZA = row._count._all;
  }

  const emptyStatusCounts = { ACTIVE: 0, INACTIVE: 0, PROSPECT: 0 };
  const clientsByStatus = { ...emptyStatusCounts };
  for (const row of clientStatusGroups) {
    if (row.status === ClientStatus.ACTIVE) clientsByStatus.ACTIVE = row._count._all;
    else if (row.status === ClientStatus.INACTIVE) clientsByStatus.INACTIVE = row._count._all;
    else if (row.status === ClientStatus.PROSPECT) clientsByStatus.PROSPECT = row._count._all;
  }

  const clientsByStatusByCategory = {
    ALL: { ...clientsByStatus },
    BUSINESS: { ...emptyStatusCounts },
    INDIVIDUAL: { ...emptyStatusCounts },
    DIZA: { ...emptyStatusCounts },
  };
  for (const row of clientStatusCategoryGroups) {
    const bucket = clientsByStatusByCategory[row.category];
    if (!bucket) continue;
    if (row.status === ClientStatus.ACTIVE) bucket.ACTIVE = row._count._all;
    else if (row.status === ClientStatus.INACTIVE) bucket.INACTIVE = row._count._all;
    else if (row.status === ClientStatus.PROSPECT) bucket.PROSPECT = row._count._all;
  }

  const tasksByStatus = { PENDING: 0, COMPLETED: 0 };
  for (const row of taskStatusGroups) {
    if (row.status === TaskStatus.PENDING) tasksByStatus.PENDING = row._count._all;
    else if (row.status === TaskStatus.COMPLETED) tasksByStatus.COMPLETED = row._count._all;
  }

  const deadlineCounts = { overdue: 0, dueSoon: 0, later: 0, filed: 0 };
  for (const item of firmDeadlines) {
    if (item.workStatus === "Completed") {
      deadlineCounts.filed += 1;
      continue;
    }
    if (item.status === "Overdue") deadlineCounts.overdue += 1;
    else if (item.status === "Due soon") deadlineCounts.dueSoon += 1;
    else deadlineCounts.later += 1;
  }

  const stateClients = new Map<string, Array<{ name: string; companyName: string }>>();
  let unspecifiedState = 0;
  for (const row of clientLocations) {
    const code = normalizeUsState(row.addressState);
    if (!code) {
      unspecifiedState += 1;
      continue;
    }
    const list = stateClients.get(code) ?? [];
    list.push({ name: row.name, companyName: row.companyName });
    stateClients.set(code, list);
  }
  const clientsByState = [...stateClients.entries()]
    .map(([state, clients]) => ({
      state,
      count: clients.length,
      clients,
    }))
    .sort((a, b) => b.count - a.count);

  const monthBuckets = Array.from({ length: 6 }, (_, index) => {
    const date = startOfMonth(subMonths(new Date(), 5 - index));
    return { key: format(date, "yyyy-MM"), label: format(date, "MMM"), count: 0 };
  });
  for (const row of workHistoryRows) {
    const key = format(startOfMonth(row.createdAt), "yyyy-MM");
    const bucket = monthBuckets.find((item) => item.key === key);
    if (bucket) bucket.count += 1;
  }

  return {
    firstName: input.firstName,
    role: input.role,
    pendingTasks,
    deadlineCount,
    dueSoon,
    charts: {
      clientsByCategory,
      clientsByStatus,
      clientsByStatusByCategory,
      tasksByStatus,
      deadlines: deadlineCounts,
      clientsByState,
      unspecifiedState,
    },
    recentActivity: recentActivityRows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
    workHistoryByMonth: isEmployee
      ? monthBuckets.map(({ label, count }) => ({ label, count }))
      : [],
    recentWorkHistory: recentWorkHistoryRows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
    })),
    tasks: tasks.map((task) => ({
      ...task,
      dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    })),
    upcomingDeadlines,
    clients,
    notifications: pageNotifications.slice(0, 5).map((notification) => ({
      id: notification.id,
      title: notification.title,
      message: notification.message,
      read: notification.read,
      createdAt: notification.createdAt.toISOString(),
    })),
  };
}
