import { auth } from "@/lib/auth";
import { getCachedTaskFormOptions } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { pageNotificationWhere } from "@/lib/page-notifications";
import { canAssignTasks } from "@/lib/permissions";
import { resolveSessionUserId } from "@/lib/session-user";
import { Prisma, Role } from "@prisma/client";

export async function getUserNotifications(userId: string) {
  return prisma.notification.findMany({
    where: pageNotificationWhere(userId),
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      type: true,
      title: true,
      message: true,
      read: true,
      createdAt: true,
    },
  });
}

/** Employees only see tasks assigned to them. Admin/Manager see the full board. */
export function tasksVisibleToUser(
  role: Role,
  userId: string,
  options?: { mine?: boolean },
): Prisma.TaskWhereInput | undefined {
  if (role === Role.EMPLOYEE || options?.mine) {
    return { assigneeId: userId };
  }
  return undefined;
}

export async function getTasksForUser(role: Role, userId: string) {
  return prisma.task.findMany({
    where: tasksVisibleToUser(role, userId),
    include: {
      assignee: { select: { id: true, firstName: true, username: true } },
      createdBy: { select: { id: true, firstName: true, username: true } },
      client: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getTaskFormOptions() {
  return getCachedTaskFormOptions();
}

export async function getTasksPageData() {
  const session = await auth();
  if (!session?.user) return null;

  const userId = await resolveSessionUserId(session.user);
  if (!userId) return null;

  const canAssign = canAssignTasks(session.user.role);

  const tasksPromise = getTasksForUser(session.user.role, userId);
  const optionsPromise = canAssign ? getTaskFormOptions() : null;

  const [tasks, options] = await Promise.all([
    tasksPromise,
    optionsPromise ?? Promise.resolve(null),
  ]);

  return {
    tasks,
    employees: options?.users ?? [],
    clients: options?.clients ?? [],
    canAssign,
    role: session.user.role,
    currentUserId: userId,
  };
}
