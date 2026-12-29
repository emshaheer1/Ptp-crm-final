import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import { belongsToClient, notFoundForScope } from "@/lib/record-scope";
import { ActivityAction, FilingStatus } from "@prisma/client";import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

const schema = z.object({
  title: z.string().min(1),
  contactName: z.string().optional(),
  contactEmail: z.string().optional(),
  contactPhone: z.string().optional(),
  notes: z.string().optional(),
  filingStatus: z.nativeEnum(FilingStatus).optional(),
  documentRef: z.string().optional(),
});

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const records = await prisma.clientRecord.findMany({
    where: { clientId },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(records);
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const record = await prisma.clientRecord.create({
    data: { clientId, ...parsed.data },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.CLIENT_RECORDS,
    description: `Created record "${record.title}" for client`,
    entityId: record.id,
    entityLabel: record.title,
    entityPath: activityPaths.clientRecords(clientId),
    clientId,
  });

  return NextResponse.json(record, { status: 201 });}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const body = await request.json();
  const parsed = schema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.clientRecord.findUnique({ where: { id: parsed.data.id } });
  if (!existing || !belongsToClient(existing.clientId, clientId)) {
    return notFoundForScope();
  }

  if (!canEditClientData(session.user.role) && !parsed.data.filingStatus) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, ...data } = parsed.data;
  const record = await prisma.clientRecord.update({ where: { id }, data });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.CLIENT_RECORDS,
    description: `Updated record "${record.title}"`,
    entityId: record.id,
    entityLabel: record.title,
    entityPath: activityPaths.clientRecords(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json(record);
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const { id } = await request.json();
  const existing = await prisma.clientRecord.findUnique({ where: { id } });
  if (!existing || !belongsToClient(existing.clientId, clientId)) {
    return notFoundForScope();
  }

  await prisma.clientRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.CLIENT_RECORDS,
    description: `Deleted record "${existing.title}"`,
    entityId: id,
    entityLabel: existing.title,
    entityPath: activityPaths.clientRecords(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
