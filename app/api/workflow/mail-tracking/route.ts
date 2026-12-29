import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canManageWorkflow } from "@/lib/permissions";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const recordSchema = z.object({
  mailingDate: z.string().optional(),
  clientName: z.string().min(1),
  companyName: z.string().optional(),
  documentType: z.string().optional(),
  description: z.string().optional(),
  trackingNumber: z.string().optional(),
  receivingDate: z.string().optional(),
  clientId: z.string().optional().nullable(),
});

function recordLabel(clientName: string, companyName: string) {
  if (clientName && companyName) return `${clientName} — ${companyName}`;
  return clientName || companyName || "Mail tracking record";
}

export async function GET() {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const records = await prisma.mailTrackingRecord.findMany({
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json(records, { headers: jsonCacheHeaders() });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const maxOrder = await prisma.mailTrackingRecord.aggregate({
    _max: { sortOrder: true },
  });

  const record = await prisma.mailTrackingRecord.create({
    data: {
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      mailingDate: parsed.data.mailingDate?.trim() ?? "",
      clientName: parsed.data.clientName.trim(),
      companyName: parsed.data.companyName?.trim() ?? "",
      documentType: parsed.data.documentType?.trim() ?? "",
      description: parsed.data.description?.trim() ?? "",
      trackingNumber: parsed.data.trackingNumber?.trim() ?? "",
      receivingDate: parsed.data.receivingDate?.trim() ?? "",
      clientId: parsed.data.clientId || null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.MAIL_TRACKING,
    description: `Created mail tracking record for "${record.clientName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.clientName, record.companyName),
    entityPath: activityPaths.mailTracking(),
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.mailTrackingRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, clientId, ...fields } = parsed.data;
  const record = await prisma.mailTrackingRecord.update({
    where: { id },
    data: {
      ...(fields.mailingDate !== undefined
        ? { mailingDate: fields.mailingDate.trim() }
        : {}),
      ...(fields.clientName !== undefined
        ? { clientName: fields.clientName.trim() }
        : {}),
      ...(fields.companyName !== undefined
        ? { companyName: fields.companyName.trim() }
        : {}),
      ...(fields.documentType !== undefined
        ? { documentType: fields.documentType.trim() }
        : {}),
      ...(fields.description !== undefined
        ? { description: fields.description.trim() }
        : {}),
      ...(fields.trackingNumber !== undefined
        ? { trackingNumber: fields.trackingNumber.trim() }
        : {}),
      ...(fields.receivingDate !== undefined
        ? { receivingDate: fields.receivingDate.trim() }
        : {}),
      ...(clientId !== undefined ? { clientId: clientId || null } : {}),
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.MAIL_TRACKING,
    description: `Updated mail tracking record for "${record.clientName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.clientName, record.companyName),
    entityPath: activityPaths.mailTracking(),
  });

  return NextResponse.json(record);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.mailTrackingRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.mailTrackingRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.MAIL_TRACKING,
    description: `Deleted mail tracking record for "${existing.clientName}"`,
    entityId: id,
    entityLabel: recordLabel(existing.clientName, existing.companyName),
    entityPath: activityPaths.mailTracking(),
  });

  return NextResponse.json({ success: true });
}
