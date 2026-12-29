import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canManageWorkflow } from "@/lib/permissions";
import {
  DEFAULT_WORKFLOW_YEAR,
  isWorkflowYear,
  parseWorkflowYear,
} from "@/lib/workflow-years";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const franchiseTaxTrackerSchema = z.object({
  year: z.number().int().refine(isWorkflowYear).optional(),
  clientId: z.string().optional(),
  companyName: z.string().optional(),
  status: z.string().optional(),
  extension: z.string().optional(),
  taxpayerNum: z.string().optional(),
  webfileNumber: z.string().optional(),
  accountStatus: z.string().optional(),
  filingStatus: z.string().optional(),
  payment: z.string().optional(),
  comments: z.string().optional(),
  additionalNotes: z.string().optional(),
});

function recordLabel(companyName: string) {
  return companyName || "Franchise tax tracker record";
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const year = parseWorkflowYear(url.searchParams.get("year"));
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const records = await prisma.franchiseTaxTrackerRecord.findMany({
    where: { year },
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
  const parsed = franchiseTaxTrackerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { clientId, year: requestedYear, ...fields } = parsed.data;
  const year = requestedYear ?? DEFAULT_WORKFLOW_YEAR;
  const maxOrder = await prisma.franchiseTaxTrackerRecord.aggregate({
    where: { year },
    _max: { sortOrder: true },
  });

  const record = await prisma.franchiseTaxTrackerRecord.create({
    data: {
      year,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      clientId: clientId || null,
      companyName: fields.companyName ?? "",
      status: fields.status ?? "",
      extension: fields.extension ?? "",
      taxpayerNum: fields.taxpayerNum ?? "",
      webfileNumber: fields.webfileNumber ?? "",
      accountStatus: fields.accountStatus ?? "",
      filingStatus: fields.filingStatus ?? "",
      payment: fields.payment ?? "",
      comments: fields.comments ?? "",
      additionalNotes: fields.additionalNotes ?? "",
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.FRANCHISE_TAX_TRACKER,
    description: `Created franchise tax tracker record for "${record.companyName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.companyName),
    entityPath: activityPaths.franchiseTaxTracker(),
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = franchiseTaxTrackerSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.franchiseTaxTrackerRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, clientId, ...fields } = parsed.data;
  const record = await prisma.franchiseTaxTrackerRecord.update({
    where: { id },
    data: {
      ...(clientId !== undefined ? { clientId: clientId || null } : {}),
      ...(fields.companyName !== undefined ? { companyName: fields.companyName } : {}),
      ...(fields.status !== undefined ? { status: fields.status } : {}),
      ...(fields.extension !== undefined ? { extension: fields.extension } : {}),
      ...(fields.taxpayerNum !== undefined ? { taxpayerNum: fields.taxpayerNum } : {}),
      ...(fields.webfileNumber !== undefined ? { webfileNumber: fields.webfileNumber } : {}),
      ...(fields.accountStatus !== undefined ? { accountStatus: fields.accountStatus } : {}),
      ...(fields.filingStatus !== undefined ? { filingStatus: fields.filingStatus } : {}),
      ...(fields.payment !== undefined ? { payment: fields.payment } : {}),
      ...(fields.comments !== undefined ? { comments: fields.comments } : {}),
      ...(fields.additionalNotes !== undefined ? { additionalNotes: fields.additionalNotes } : {}),
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.FRANCHISE_TAX_TRACKER,
    description: `Updated franchise tax tracker record for "${record.companyName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.companyName),
    entityPath: activityPaths.franchiseTaxTracker(),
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

  const existing = await prisma.franchiseTaxTrackerRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.franchiseTaxTrackerRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.FRANCHISE_TAX_TRACKER,
    description: `Deleted franchise tax tracker record for "${existing.companyName}"`,
    entityId: id,
    entityLabel: recordLabel(existing.companyName),
    entityPath: activityPaths.franchiseTaxTracker(),
  });

  return NextResponse.json({ success: true });
}
