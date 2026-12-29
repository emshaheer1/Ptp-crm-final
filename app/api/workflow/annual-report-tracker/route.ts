import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canManageWorkflow } from "@/lib/permissions";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
import { dueDateFromLastFiled, formatAnnualReportField, type AnnualReportTrackerFieldKey } from "@/lib/annual-report-tracker";
import {
  DEFAULT_WORKFLOW_YEAR,
  isWorkflowYear,
  parseWorkflowYear,
} from "@/lib/workflow-years";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const annualReportTrackerSchema = z.object({
  year: z.number().int().refine(isWorkflowYear).optional(),
  clientId: z.string().optional(),
  companyName: z.string().optional(),
  owner: z.string().optional(),
  fileNumber: z.string().optional(),
  incorporationDate: z.string().optional(),
  lastFiled: z.string().optional(),
  status: z.string().optional(),
  state: z.string().optional(),
  registerAgent: z.string().optional(),
  dueDate: z.string().optional(),
  notes: z.string().optional(),
});

function withComputedDueDate<T extends { lastFiled?: string; dueDate?: string }>(fields: T) {
  if (fields.lastFiled === undefined) return fields;
  const dueDate = dueDateFromLastFiled(fields.lastFiled);
  if (dueDate === null) return fields;
  return { ...fields, dueDate };
}

function withProfessionalCase<T extends Record<string, string | undefined>>(fields: T): T {
  const next = { ...fields };
  for (const [key, value] of Object.entries(next)) {
    if (typeof value === "string") {
      (next as Record<string, string | undefined>)[key] = formatAnnualReportField(
        key as AnnualReportTrackerFieldKey,
        value,
      );
    }
  }
  return next;
}

function recordLabel(companyName: string) {
  return companyName || "Annual report tracker record";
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

  const records = await prisma.annualReportTrackerRecord.findMany({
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
  const parsed = annualReportTrackerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { clientId, year: requestedYear, ...rawFields } = parsed.data;
  const year = requestedYear ?? DEFAULT_WORKFLOW_YEAR;
  const fields = withComputedDueDate(withProfessionalCase(rawFields));
  const maxOrder = await prisma.annualReportTrackerRecord.aggregate({
    where: { year },
    _max: { sortOrder: true },
  });

  const record = await prisma.annualReportTrackerRecord.create({
    data: {
      year,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      clientId: clientId || null,
      companyName: fields.companyName ?? "",
      owner: fields.owner ?? "",
      fileNumber: fields.fileNumber ?? "",
      incorporationDate: fields.incorporationDate ?? "",
      lastFiled: fields.lastFiled ?? "",
      status: fields.status ?? "",
      state: fields.state ?? "",
      registerAgent: fields.registerAgent ?? "",
      dueDate: fields.dueDate ?? "",
      notes: fields.notes ?? "",
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.ANNUAL_REPORT_TRACKER,
    description: `Created annual report tracker record for "${record.companyName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.companyName),
    entityPath: activityPaths.annualReportTracker(),
  });

  scheduleDeadlineSync();
  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = annualReportTrackerSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.annualReportTrackerRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, clientId, year: _year, ...rawFields } = parsed.data;
  const fields = withComputedDueDate(withProfessionalCase(rawFields));
  const record = await prisma.annualReportTrackerRecord.update({
    where: { id },
    data: {
      ...(clientId !== undefined ? { clientId: clientId || null } : {}),
      ...(fields.companyName !== undefined ? { companyName: fields.companyName } : {}),
      ...(fields.owner !== undefined ? { owner: fields.owner } : {}),
      ...(fields.fileNumber !== undefined ? { fileNumber: fields.fileNumber } : {}),
      ...(fields.incorporationDate !== undefined
        ? { incorporationDate: fields.incorporationDate }
        : {}),
      ...(fields.lastFiled !== undefined ? { lastFiled: fields.lastFiled } : {}),
      ...(fields.status !== undefined ? { status: fields.status } : {}),
      ...(fields.state !== undefined ? { state: fields.state } : {}),
      ...(fields.registerAgent !== undefined ? { registerAgent: fields.registerAgent } : {}),
      ...(fields.dueDate !== undefined ? { dueDate: fields.dueDate } : {}),
      ...(fields.notes !== undefined ? { notes: fields.notes } : {}),
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.ANNUAL_REPORT_TRACKER,
    description: `Updated annual report tracker record for "${record.companyName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.companyName),
    entityPath: activityPaths.annualReportTracker(),
  });

  scheduleDeadlineSync();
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

  const existing = await prisma.annualReportTrackerRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.annualReportTrackerRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.ANNUAL_REPORT_TRACKER,
    description: `Deleted annual report tracker record for "${existing.companyName}"`,
    entityId: id,
    entityLabel: recordLabel(existing.companyName),
    entityPath: activityPaths.annualReportTracker(),
  });

  return NextResponse.json({ success: true });
}
