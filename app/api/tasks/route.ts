import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canAssignTasks, canClearLists } from "@/lib/permissions";
import { invalidClearPinResponse, readJsonBody } from "@/lib/clear-pin";
import { notifyTaskAssignment, scheduleDeadlineSync } from "@/lib/notification-sync";
import { tasksVisibleToUser } from "@/lib/page-data";
import { resolveSessionUserId } from "@/lib/session-user";
import { ActivityAction, Role, TaskStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const mine = searchParams.get("mine") === "true";

  const tasks = await prisma.task.findMany({
    where: tasksVisibleToUser(session.user.role, userId, { mine }),
    include: {
      assignee: { select: { id: true, firstName: true, username: true } },
      createdBy: { select: { id: true, firstName: true, username: true } },
      client: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json(tasks);
}

const taskSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  assigneeId: z.string().min(1),
  clientId: z.string().optional(),
  dueDate: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canAssignTasks(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const createdById = await resolveSessionUserId(session.user);
  if (!createdById) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = taskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const assignee = await prisma.user.findUnique({
    where: { id: parsed.data.assigneeId },
  });

  const assignableRoles: Role[] = [Role.ADMIN, Role.MANAGER, Role.EMPLOYEE];
  if (!assignee || !assignableRoles.includes(assignee.role)) {
    return NextResponse.json({ error: "Invalid assignee" }, { status: 400 });
  }

  const task = await prisma.task.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      assigneeId: parsed.data.assigneeId,
      createdById,
      clientId: parsed.data.clientId || null,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
    },
    include: {
      assignee: { select: { firstName: true } },
      client: { select: { name: true } },
    },
  });

  await notifyTaskAssignment({
    taskId: task.id,
    title: task.title,
    assigneeId: task.assigneeId,
    assigneeName: task.assignee.firstName,
    assignerName: session.user.firstName,
    assignerRole: session.user.role,
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.TASKS,
    description: `Created task "${task.title}" assigned to ${task.assignee.firstName}${task.client ? ` for ${task.client.name}` : ""}`,
    entityId: task.id,
    entityLabel: task.title,
    entityPath: activityPaths.tasks(),
    clientId: task.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(task, { status: 201 });
}

const updateSchema = z.object({
  status: z.nativeEnum(TaskStatus).optional(),
  title: z.string().min(1).optional(),
  description: z.string().optional(),
});

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = updateSchema.extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const existing = await prisma.task.findUnique({ where: { id: parsed.data.id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isAssignee = existing.assigneeId === userId;

  if (!isAssignee) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (parsed.data.status === undefined) {
    return NextResponse.json({ error: "Status is required" }, { status: 400 });
  }

  const task = await prisma.task.update({
    where: { id: parsed.data.id },
    data: {
      status: parsed.data.status,
    },
    include: {
      assignee: { select: { firstName: true } },
      client: { select: { name: true } },
    },
  });

  const isStatusUpdate = parsed.data.status !== undefined;
  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.TASKS,
    description: isStatusUpdate
      ? `Updated task "${task.title}" status to ${task.status}`
      : `Updated task "${task.title}"`,
    entityId: task.id,
    entityLabel: task.title,
    entityPath: activityPaths.tasks(),
    clientId: task.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(task);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canClearLists(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await readJsonBody(request);
  const pinError = invalidClearPinResponse(body.pin);
  if (pinError) return pinError;

  const { count } = await prisma.task.deleteMany();

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.TASKS,
    description: `Cleared all assigned tasks (${count})`,
    entityPath: activityPaths.tasks(),
  });

  return NextResponse.json({ success: true, count });
}