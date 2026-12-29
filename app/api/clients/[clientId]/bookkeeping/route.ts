import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import { belongsToClient, notFoundForScope } from "@/lib/record-scope";
import { ActivityAction, FilingStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

const schema = z.object({
  period: z.string().min(1),
  revenue: z.number().optional(),
  expenses: z.number().optional(),
  dueDate: z.string().optional(),
  reconciliationStatus: z.nativeEnum(FilingStatus).optional(),
  notes: z.string().optional(),
});

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const entries = await prisma.bookkeepingEntry.findMany({
    where: { clientId },
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(entries);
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

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { name: true },
  });

  const entry = await prisma.bookkeepingEntry.create({
    data: {
      clientId,
      ...parsed.data,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.BOOKKEEPING_ENTRIES,
    description: `Created bookkeeping entry (${entry.period}) for "${client?.name ?? clientId}"`,
    entityId: entry.id,
    entityLabel: client?.name,
    entityPath: activityPaths.bookkeepingEntries(clientId),
    clientId,
  });

  return NextResponse.json(entry, { status: 201 });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const body = await request.json();
  const parsed = schema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.bookkeepingEntry.findUnique({
    where: { id: parsed.data.id },
    include: { client: { select: { name: true } } },
  });
  if (!existing || !belongsToClient(existing.clientId, clientId)) {
    return notFoundForScope();
  }

  if (!canEditClientData(session.user.role) && !parsed.data.reconciliationStatus) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, dueDate, ...rest } = parsed.data;
  const entry = await prisma.bookkeepingEntry.update({
    where: { id },
    data: {
      ...rest,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.BOOKKEEPING_ENTRIES,
    description: `Updated bookkeeping entry (${entry.period}) for "${existing.client.name}"`,
    entityId: entry.id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.bookkeepingEntries(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json(entry);
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const { id } = await request.json();
  const existing = await prisma.bookkeepingEntry.findUnique({
    where: { id },
    include: { client: { select: { name: true } } },
  });
  if (!existing || !belongsToClient(existing.clientId, clientId)) {
    return notFoundForScope();
  }

  await prisma.bookkeepingEntry.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.BOOKKEEPING_ENTRIES,
    description: `Deleted bookkeeping entry (${existing.period}) for "${existing.client.name}"`,
    entityId: id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.bookkeepingEntries(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
