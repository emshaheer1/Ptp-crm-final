import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canEditClientData } from "@/lib/permissions";
import {
  isDizaBookkeepingMonth,
  isDizaBookkeepingYear,
  parseDizaBookkeepingMonth,
  parseDizaBookkeepingYear,
} from "@/lib/diza-bookkeeping";
import { prisma } from "@/lib/prisma";
import { ActivityAction, DizaBookkeepingStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const taskSchema = z.object({
  serialNumber: z.number().int().positive(),
  taskName: z.string().trim().min(1),
  taskDescription: z.string().trim().min(1),
  actionOwner: z.string().trim().min(1),
  informationDependency: z.string().trim().min(1),
  informationProvider: z.string().trim().optional().nullable(),
  dueDate: z.string().trim().min(1),
});

const statusUpdateSchema = z.object({
  id: z.string().min(1),
  status: z.nativeEnum(DizaBookkeepingStatus),
  year: z.number().int(),
  month: z.number().int(),
});

function withMonthStatus(
  tasks: Array<{
    id: string;
    serialNumber: number;
    taskName: string;
    taskDescription: string;
    actionOwner: string;
    informationDependency: string;
    informationProvider: string | null;
    dueDate: string;
    createdAt: Date;
    updatedAt: Date;
  }>,
  statusByTaskId: Map<string, DizaBookkeepingStatus>,
) {
  return tasks.map((task) => ({
    ...task,
    status: statusByTaskId.get(task.id) ?? DizaBookkeepingStatus.PENDING,
  }));
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const year = parseDizaBookkeepingYear(searchParams.get("year"), 2026);
  const month = parseDizaBookkeepingMonth(searchParams.get("month"), 1);

  const [tasks, monthStatuses] = await Promise.all([
    prisma.dizaBookkeepingTask.findMany({
      orderBy: { serialNumber: "asc" },
    }),
    prisma.dizaBookkeepingMonthStatus.findMany({
      where: { year, month },
      select: { taskId: true, status: true },
    }),
  ]);

  const statusByTaskId = new Map(
    monthStatuses.map((row) => [row.taskId, row.status] as const),
  );

  return NextResponse.json(withMonthStatus(tasks, statusByTaskId));
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = taskSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const duplicate = await prisma.dizaBookkeepingTask.findUnique({
    where: { serialNumber: parsed.data.serialNumber },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json(
      { error: "A task with this S.No already exists." },
      { status: 409 },
    );
  }

  const task = await prisma.dizaBookkeepingTask.create({
    data: {
      ...parsed.data,
      informationProvider: parsed.data.informationProvider || null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.DIZA_BOOKKEEPING,
    description: `Created Diza bookkeeping task "${task.taskName}"`,
    entityId: task.id,
    entityLabel: task.taskName,
    entityPath: activityPaths.dizaBookkeeping(),
  });

  return NextResponse.json(
    { ...task, status: DizaBookkeepingStatus.PENDING },
    { status: 201 },
  );
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();

  // Month-scoped status update
  if (body.status !== undefined && body.year !== undefined && body.month !== undefined) {
    const parsed = statusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    if (!isDizaBookkeepingYear(parsed.data.year) || !isDizaBookkeepingMonth(parsed.data.month)) {
      return NextResponse.json({ error: "Invalid year or month" }, { status: 400 });
    }

    const existing = await prisma.dizaBookkeepingTask.findUnique({
      where: { id: parsed.data.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const monthStatus = await prisma.dizaBookkeepingMonthStatus.upsert({
      where: {
        taskId_year_month: {
          taskId: parsed.data.id,
          year: parsed.data.year,
          month: parsed.data.month,
        },
      },
      create: {
        taskId: parsed.data.id,
        year: parsed.data.year,
        month: parsed.data.month,
        status: parsed.data.status,
      },
      update: {
        status: parsed.data.status,
      },
    });

    await logActivity(session.user, {
      action: ActivityAction.UPDATE,
      module: ACTIVITY_MODULES.DIZA_BOOKKEEPING,
      description: `Updated Diza bookkeeping task "${existing.taskName}" status to ${monthStatus.status} for ${parsed.data.year}-${String(parsed.data.month).padStart(2, "0")}`,
      entityId: existing.id,
      entityLabel: existing.taskName,
      entityPath: activityPaths.dizaBookkeeping(),
    });

    return NextResponse.json({
      ...existing,
      status: monthStatus.status,
      year: monthStatus.year,
      month: monthStatus.month,
    });
  }

  const parsed = taskSchema
    .partial()
    .extend({ id: z.string().min(1) })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.dizaBookkeepingTask.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (
    parsed.data.serialNumber !== undefined &&
    parsed.data.serialNumber !== existing.serialNumber
  ) {
    const duplicate = await prisma.dizaBookkeepingTask.findUnique({
      where: { serialNumber: parsed.data.serialNumber },
      select: { id: true },
    });
    if (duplicate) {
      return NextResponse.json(
        { error: "A task with this S.No already exists." },
        { status: 409 },
      );
    }
  }

  const { id, ...data } = parsed.data;
  const task = await prisma.dizaBookkeepingTask.update({
    where: { id },
    data: {
      ...data,
      ...(data.informationProvider !== undefined
        ? { informationProvider: data.informationProvider || null }
        : {}),
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.DIZA_BOOKKEEPING,
    description: `Updated Diza bookkeeping task "${task.taskName}"`,
    entityId: task.id,
    entityLabel: task.taskName,
    entityPath: activityPaths.dizaBookkeeping(),
  });

  return NextResponse.json(task);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.dizaBookkeepingTask.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.dizaBookkeepingTask.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.DIZA_BOOKKEEPING,
    description: `Deleted Diza bookkeeping task "${existing.taskName}"`,
    entityId: id,
    entityLabel: existing.taskName,
    entityPath: activityPaths.dizaBookkeeping(),
  });

  return NextResponse.json({ success: true });
}
