import { ActivityAction, Role } from "@prisma/client";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { pathnameFromReferer, resolveSourcePagePath } from "@/lib/source-page-path";
import { resolveSessionUserId } from "@/lib/session-user";
import {
  logWorkHistory,
  workHistoryFromActivity,
  type ActivityWorkHistoryOverride,
} from "@/lib/work-history";

export {
  ACTIVITY_MODULES,
  activityActionClassName,
  activityActionLabel,
  activityRoleLabel,
} from "@/lib/activity-log-display";

export type ActivityUser = {
  id: string;
  username: string;
  firstName: string;
  role: Role;
};

/** Resolve DB user id — session ids go stale after reseed; fall back to username. */
async function resolveUserDbId(user: Pick<ActivityUser, "id" | "username">) {
  return resolveSessionUserId(user);
}

async function sourcePathFromHeaders() {
  try {
    const headerList = await headers();
    return pathnameFromReferer(headerList.get("referer"));
  } catch {
    return null;
  }
}

export async function logActivity(
  user: ActivityUser,
  data: {
    action: ActivityAction;
    module: string;
    description: string;
    entityId?: string | null;
    entityLabel?: string | null;
    entityPath?: string | null;
    clientId?: string | null;
    workHistory?: ActivityWorkHistoryOverride;
  }
) {
  try {
    const userId = await resolveUserDbId(user);
    if (!userId) {
      console.error("Failed to log activity: user not found in database", user.username);
      return;
    }

    const entityPath = resolveSourcePagePath({
      sourcePath: await sourcePathFromHeaders(),
      fallback: data.entityPath,
      clientId: data.clientId,
    });

    await prisma.activityLog.create({
      data: {
        userId,
        userName: user.firstName,
        userEmail: user.username,
        userRole: user.role,
        action: data.action,
        module: data.module,
        description: data.description,
        entityId: data.entityId ?? null,
        entityLabel: data.entityLabel ?? null,
        entityPath,
      },
    });

    const workHistory = workHistoryFromActivity({
      action: data.action,
      module: data.module,
      description: data.description,
      entityId: data.entityId,
      entityLabel: data.entityLabel,
      entityPath,
      workHistory: data.workHistory,
    });
    if (workHistory) {
      await logWorkHistory({ id: userId, username: user.username }, workHistory);
    }
  } catch (error) {
    console.error("Failed to log activity:", error);
  }
}

export async function getActivityLogUnreadCount(user: Pick<ActivityUser, "id" | "username">) {
  const { unreadCount } = await getActivityLogViewState(user);
  return unreadCount;
}

export async function getActivityLogViewState(user: Pick<ActivityUser, "id" | "username">) {
  const userId = await resolveUserDbId(user);
  if (!userId) return { lastViewedAt: null as Date | null, unreadCount: 0 };

  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { activityLogLastViewedAt: true },
  });

  const lastViewedAt = dbUser?.activityLogLastViewedAt ?? null;

  const unreadCount = await prisma.activityLog.count({
    where: lastViewedAt ? { createdAt: { gt: lastViewedAt } } : undefined,
  });

  return { lastViewedAt, unreadCount };
}

export async function markActivityLogViewed(user: Pick<ActivityUser, "id" | "username">) {
  const userId = await resolveUserDbId(user);
  if (!userId) return;

  await prisma.user.updateMany({
    where: { id: userId },
    data: { activityLogLastViewedAt: new Date() },
  });
}
