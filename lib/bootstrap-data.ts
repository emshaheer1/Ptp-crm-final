import { ClientCategory, Role } from "@prisma/client";
import { ACTIVITY_LOG_PAGE_SIZE } from "@/lib/activity-log-display";
import {
  getCachedClientsList,
  getCachedTaskFormOptions,
} from "@/lib/cached-queries";
import { getDashboardOverviewData } from "@/lib/dashboard-overview";
import { getUserNotifications, getTasksForUser } from "@/lib/page-data";
import { canAssignTasks, canManageWorkflow, canViewActivityLog, canViewLoginHistory } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { DEFAULT_TAX_TRACKER_YEAR, DEFAULT_WORKFLOW_YEAR } from "@/lib/workflow-years";

export type BootstrapUser = {
  id: string;
  username: string;
  firstName: string;
  role: Role;
};

function serializeDates<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

async function getDashboardForUser(user: BootstrapUser) {
  const dashboard = await getDashboardOverviewData({
    userId: user.id,
    role: user.role,
    firstName: user.firstName,
  });

  return {
    ...dashboard,
    adminNotifications: dashboard.notifications,
  };
}

async function getActivityLogForUser(userId: string) {
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { activityLogLastViewedAt: true },
  });
  const lastViewedAt = dbUser?.activityLogLastViewedAt ?? null;

  const [logs, unreadCount, total] = await Promise.all([
    prisma.activityLog.findMany({
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_LOG_PAGE_SIZE,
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
    prisma.activityLog.count({
      where: lastViewedAt ? { createdAt: { gt: lastViewedAt } } : undefined,
    }),
    prisma.activityLog.count(),
  ]);

  return {
    logs,
    unreadCount,
    lastViewedAt,
    page: 1,
    pageSize: ACTIVITY_LOG_PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / ACTIVITY_LOG_PAGE_SIZE)),
  };
}

async function getTasksBootstrap(user: BootstrapUser) {
  const canAssign = canAssignTasks(user.role);
  const [tasks, options] = await Promise.all([
    getTasksForUser(user.role, user.id),
    canAssign ? getCachedTaskFormOptions() : Promise.resolve(null),
  ]);

  return {
    tasks,
    employees: options?.users ?? [],
    clients: options?.clients ?? [],
    canAssign,
    role: user.role,
    currentUserId: user.id,
  };
}

export async function getBootstrapData(user: BootstrapUser) {
  const isAdmin = user.role === Role.ADMIN;
  const canSeeActivityLog = canViewActivityLog(user);
  const canWorkflow = canManageWorkflow(user);
  const canHistory = canViewLoginHistory(user.role);

  const [
    dashboard,
    clientsAll,
    clientsBusiness,
    clientsIndividual,
    clientsDiza,
    tasks,
    notifications,
    activityLog,
    users,
    loginHistory,
    workLog,
    taxTracker,
    franchiseTaxTracker,
    annualReportTracker,
  ] = await Promise.all([
    getDashboardForUser(user),
    getCachedClientsList(),
    getCachedClientsList(ClientCategory.BUSINESS),
    getCachedClientsList(ClientCategory.INDIVIDUAL),
    getCachedClientsList(ClientCategory.DIZA),
    getTasksBootstrap(user),
    getUserNotifications(user.id),
    canSeeActivityLog ? getActivityLogForUser(user.id) : Promise.resolve(null),
    isAdmin
      ? prisma.user.findMany({
          select: {
            id: true,
            username: true,
            firstName: true,
            role: true,
          },
          orderBy: { firstName: "asc" },
        })
      : Promise.resolve(null),
    canHistory
      ? prisma.loginSession.findMany({
          include: {
            user: { select: { firstName: true, username: true, role: true } },
          },
          orderBy: { loginAt: "desc" },
          take: 100,
        })
      : Promise.resolve(null),
    canWorkflow
      ? prisma.additionalWorkLog.findMany({
          where: { year: DEFAULT_WORKFLOW_YEAR },
          orderBy: { sortOrder: "asc" },
        })
      : Promise.resolve(null),
    canWorkflow
      ? prisma.taxTrackerRecord.findMany({
          where: { year: DEFAULT_TAX_TRACKER_YEAR, kind: "OLD" },
          orderBy: { sortOrder: "asc" },
        })
      : Promise.resolve(null),
    canWorkflow
      ? prisma.franchiseTaxTrackerRecord.findMany({
          where: { year: DEFAULT_WORKFLOW_YEAR },
          orderBy: { sortOrder: "asc" },
        })
      : Promise.resolve(null),
    canWorkflow
      ? prisma.annualReportTrackerRecord.findMany({
          where: { year: DEFAULT_WORKFLOW_YEAR },
          orderBy: { sortOrder: "asc" },
        })
      : Promise.resolve(null),
  ]);

  return serializeDates({
    dashboard,
    clients: {
      all: clientsAll,
      business: clientsBusiness,
      individual: clientsIndividual,
      diza: clientsDiza,
    },
    tasks,
    notifications,
    activityLog,
    admin: users ? { users, loginHistory } : null,
    workLog,
    taxTracker,
    franchiseTaxTracker,
    annualReportTracker,
  });
}

export type BootstrapPayload = Awaited<ReturnType<typeof getBootstrapData>>;
