import { auth } from "@/lib/auth";
import { markActivityLogViewed } from "@/lib/activity-log";
import {
  ACTIVITY_LOG_PAGE_SIZE,
  activityActionLabel,
  activityRoleLabel,
} from "@/lib/activity-log-display";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { invalidClearPinResponse, readJsonBody } from "@/lib/clear-pin";
import { canViewActivityLog } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ActivityAction, Prisma, Role } from "@prisma/client";
import { NextResponse } from "next/server";

const activityLogSelect = {
  id: true,
  userName: true,
  userEmail: true,
  userRole: true,
  action: true,
  module: true,
  description: true,
  entityId: true,
  entityLabel: true,
  entityPath: true,
  createdAt: true,
} as const;

function parsePage(value: string | null) {
  const page = Math.floor(Number(value ?? 1));
  return Number.isFinite(page) && page > 0 ? page : 1;
}

function parsePageSize(value: string | null) {
  const size = Math.floor(Number(value ?? ACTIVITY_LOG_PAGE_SIZE));
  if (!Number.isFinite(size) || size < 1) return ACTIVITY_LOG_PAGE_SIZE;
  return Math.min(size, 100);
}

function activityLogSearchWhere(q: string): Prisma.ActivityLogWhereInput | undefined {
  const query = q.trim().slice(0, 80);
  if (!query) return undefined;
  const lowered = query.toLowerCase();
  const filters: Prisma.ActivityLogWhereInput[] = [
    { userName: { contains: query, mode: "insensitive" } },
    { userEmail: { contains: query, mode: "insensitive" } },
    { module: { contains: query, mode: "insensitive" } },
    { description: { contains: query, mode: "insensitive" } },
    { entityLabel: { contains: query, mode: "insensitive" } },
  ];
  const actions = Object.values(ActivityAction).filter((action) =>
    activityActionLabel(action).toLowerCase().includes(lowered),
  );
  if (actions.length > 0) filters.push({ action: { in: actions } });
  const roles = Object.values(Role).filter((role) =>
    activityRoleLabel(role).toLowerCase().includes(lowered),
  );
  if (roles.length > 0) filters.push({ userRole: { in: roles } });
  return { OR: filters };
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !canViewActivityLog(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const userId = session.user.id;
  const { searchParams } = new URL(request.url);
  const requestedPage = parsePage(searchParams.get("page"));
  const pageSize = parsePageSize(searchParams.get("limit"));
  const searchWhere = activityLogSearchWhere(searchParams.get("q") ?? "");

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { activityLogLastViewedAt: true },
  });
  const lastViewedAt = dbUser?.activityLogLastViewedAt ?? null;

  const [total, logs, unreadCount] = await Promise.all([
    prisma.activityLog.count({ where: searchWhere }),
    prisma.activityLog.findMany({
      where: searchWhere,
      orderBy: { createdAt: "desc" },
      skip: (requestedPage - 1) * pageSize,
      take: pageSize,
      select: activityLogSelect,
    }),
    prisma.activityLog.count({
      where: lastViewedAt ? { createdAt: { gt: lastViewedAt } } : undefined,
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return NextResponse.json(
    {
      logs: logs.map((log) => ({
        ...log,
        createdAt: log.createdAt.toISOString(),
      })),
      unreadCount,
      lastViewedAt: lastViewedAt?.toISOString() ?? null,
      page: requestedPage,
      pageSize,
      total,
      totalPages,
    },
    { headers: jsonCacheHeaders() }
  );
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== Role.ADMIN) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await readJsonBody(request);
  const pinError = invalidClearPinResponse(body.pin);
  if (pinError) return pinError;

  await prisma.activityLog.deleteMany();
  return NextResponse.json({ success: true });
}

export async function PATCH() {
  const session = await auth();
  if (!session?.user || !canViewActivityLog(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await markActivityLogViewed(session.user);
  return NextResponse.json({ success: true });
}
