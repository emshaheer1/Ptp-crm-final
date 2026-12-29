import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { isDescriptionRequired } from "@/lib/bookkeeping-records";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
import { getClientServiceScope, namedOrOwnedWhere } from "@/lib/diza-client-scope";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  ActivityAction,
  BookkeepingRecordStatus,
  BookkeepingSchedule,
} from "@prisma/client";import { NextResponse } from "next/server";
import { z } from "zod";

const recordSchema = z.object({
  clientName: z.string().min(1),
  clientId: z.string().optional().nullable(),
  schedule: z.nativeEnum(BookkeepingSchedule),
  dueDate: z.string().nullable().optional(),
  status: z.nativeEnum(BookkeepingRecordStatus),
  description: z.string().optional().nullable(),
});

function validateDescription(
  status: BookkeepingRecordStatus,
  description: string | null | undefined
) {
  if (isDescriptionRequired(status) && !description?.trim()) {
    return "Description is required when status is Pending or Not Started.";
  }
  return null;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const clientId = new URL(request.url).searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }
  const scope = await getClientServiceScope(clientId);
  if (!scope) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  const records = await prisma.bookkeepingRecord.findMany({
    where: namedOrOwnedWhere(scope),
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(records);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const descriptionError = validateDescription(
    parsed.data.status,
    parsed.data.description
  );
  if (descriptionError) {
    return NextResponse.json({ error: descriptionError }, { status: 400 });
  }

  const record = await prisma.bookkeepingRecord.create({
    data: {
      clientName: parsed.data.clientName.trim(),
      clientId: parsed.data.clientId || null,
      schedule: parsed.data.schedule,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      status: parsed.data.status,
      description: parsed.data.description?.trim() || null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.BOOKKEEPING_RECORDS,
    description: `Created bookkeeping record for "${record.clientName}" (${record.schedule}, status: ${record.status})`,
    entityId: record.id,
    entityLabel: record.clientName,
    entityPath: activityPaths.bookkeepingRecords(record.clientId),
    clientId: record.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(record, { status: 201 });}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.bookkeepingRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const nextStatus = parsed.data.status ?? existing.status;
  const nextDescription =
    parsed.data.description !== undefined
      ? parsed.data.description
      : existing.description;

  const descriptionError = validateDescription(nextStatus, nextDescription);
  if (descriptionError) {
    return NextResponse.json({ error: descriptionError }, { status: 400 });
  }

  const { id, dueDate, description, clientId, clientName, ...rest } = parsed.data;
  const record = await prisma.bookkeepingRecord.update({
    where: { id },
    data: {
      ...rest,
      clientName: clientName?.trim(),
      clientId:
        clientId === undefined ? undefined : clientId || null,
      dueDate:
        dueDate === undefined
          ? undefined
          : dueDate
            ? new Date(dueDate)
            : null,
      description:
        description === undefined
          ? undefined
          : description?.trim() || null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.BOOKKEEPING_RECORDS,
    description: `Updated bookkeeping record for "${record.clientName}" (${record.schedule}, status: ${record.status})`,
    entityId: record.id,
    entityLabel: record.clientName,
    entityPath: activityPaths.bookkeepingRecords(record.clientId),
    clientId: record.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(record);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.bookkeepingRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.bookkeepingRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.BOOKKEEPING_RECORDS,
    description: `Deleted bookkeeping record for "${existing.clientName}"`,
    entityId: id,
    entityLabel: existing.clientName,
    entityPath: activityPaths.bookkeepingRecords(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
