import { jsonCacheHeaders } from "@/lib/cached-queries";
import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import {
  belongsToClientScope,
  getClientServiceScope,
} from "@/lib/diza-client-scope";
import { notFoundForScope } from "@/lib/record-scope";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
import { ActivityAction, PaySchedule, PayrollStatus } from "@prisma/client";import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

const schema = z.object({
  paySchedule: z.nativeEnum(PaySchedule),
  dueDate: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  status: z.nativeEnum(PayrollStatus).optional(),
});

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const records = await prisma.payrollRecord.findMany({
    where: { clientId: { in: scope.clientIds } },
    orderBy: { dueDate: "asc" },
  });
  return NextResponse.json(records, { headers: jsonCacheHeaders() });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const client = { name: scope.name };

  const record = await prisma.payrollRecord.create({    data: {
      clientId,
      paySchedule: parsed.data.paySchedule,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      description: parsed.data.description,
      status: parsed.data.status ?? PayrollStatus.NOT_STARTED,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.PAYROLL,
    description: `Created payroll record for "${client?.name ?? clientId}" (${record.paySchedule})`,
    entityId: record.id,
    entityLabel: client?.name,
    entityPath: activityPaths.payroll(clientId),
    clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(record, { status: 201 });}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  const parsed = schema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.payrollRecord.findUnique({
    where: { id: parsed.data.id },
    include: { client: { select: { name: true } } },
  });
  if (!existing || !belongsToClientScope(existing.clientId, scope)) {
    return notFoundForScope();
  }

  const isStatusOnly =
    parsed.data.status !== undefined &&
    parsed.data.paySchedule === undefined &&
    parsed.data.dueDate === undefined &&
    parsed.data.description === undefined;

  if (!canEditClientData(session.user.role) && !isStatusOnly) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, dueDate, description, ...rest } = parsed.data;
  const record = await prisma.payrollRecord.update({
    where: { id },
    data: {
      ...rest,
      dueDate: dueDate === undefined ? undefined : dueDate ? new Date(dueDate) : null,
      description: description === undefined ? undefined : description,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.PAYROLL,
    description: `Updated payroll record for "${existing.client.name}" (status: ${record.status})`,
    entityId: record.id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.payroll(existing.clientId),
    clientId: existing.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(record);
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { id } = await request.json();
  const existing = await prisma.payrollRecord.findUnique({
    where: { id },
    include: { client: { select: { name: true } } },
  });
  if (!existing || !belongsToClientScope(existing.clientId, scope)) {
    return notFoundForScope();
  }

  await prisma.payrollRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.PAYROLL,
    description: `Deleted payroll record for "${existing.client.name}"`,
    entityId: id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.payroll(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
