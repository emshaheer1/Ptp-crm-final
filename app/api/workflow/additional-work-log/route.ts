import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import {
  WORK_LOG_ADMIN_NAMES,
  WORK_LOG_BILLING_STATUSES,
  WORK_LOG_INVOICE_STATUSES,
} from "@/lib/additional-work-log";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canManageWorkflow } from "@/lib/permissions";
import {
  DEFAULT_WORKFLOW_YEAR,
  isWorkLogYear,
  parseWorkLogYear,
  workLogYearFromDate,
} from "@/lib/workflow-years";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const workLogSchema = z.object({
  year: z.number().int().refine(isWorkLogYear).optional(),
  workDate: z.string().optional(),
  personnel: z.enum(WORK_LOG_ADMIN_NAMES),
  clientName: z.string().optional(),
  clientId: z.string().optional(),
  descriptionOfWork: z.string().optional(),
  amountPaidByPta: z.string().optional(),
  billingStatus: z.enum(WORK_LOG_BILLING_STATUSES).optional(),
  invoiceStatus: z.enum(WORK_LOG_INVOICE_STATUSES).optional(),
  invoiceAmountPta: z.string().optional(),
  remarks: z.string().optional(),
});

function formatWorkDateLabel(workDate: string) {
  return workDate || "—";
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const year = parseWorkLogYear(url.searchParams.get("year"));
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const logs = await prisma.additionalWorkLog.findMany({
    where: { year },
    include: { client: { select: { id: true, name: true } } },
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json(logs, { headers: jsonCacheHeaders() });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = workLogSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const year =
    workLogYearFromDate(parsed.data.workDate) ??
    parsed.data.year ??
    DEFAULT_WORKFLOW_YEAR;

  const maxOrder = await prisma.additionalWorkLog.aggregate({
    where: { year },
    _max: { sortOrder: true },
  });

  const log = await prisma.additionalWorkLog.create({
    data: {
      year,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      workDate: parsed.data.workDate ?? "",
      personnel: parsed.data.personnel,
      clientName: parsed.data.clientName ?? "",
      clientId: parsed.data.clientId || null,
      descriptionOfWork: parsed.data.descriptionOfWork ?? "",
      amountPaidByPta: parsed.data.amountPaidByPta ?? "",
      billingStatus: parsed.data.billingStatus ?? "",
      invoiceStatus: parsed.data.invoiceStatus ?? "",
      invoiceAmountPta: parsed.data.invoiceAmountPta ?? "",
      remarks: parsed.data.remarks,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.ADDITIONAL_WORK_LOG,
    description: `Created work log for "${log.clientName}" by ${log.personnel} on ${formatWorkDateLabel(log.workDate)}`,
    entityId: log.id,
    entityLabel: log.clientName,
    entityPath: activityPaths.additionalWorkLog(),
  });

  return NextResponse.json(log, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = workLogSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.additionalWorkLog.findUnique({ where: { id: parsed.data.id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, clientId, year: requestedYear, workDate, ...rest } = parsed.data;
  const nextYear =
    workLogYearFromDate(workDate ?? existing.workDate) ??
    requestedYear ??
    existing.year;
  const maxOrder =
    nextYear !== existing.year
      ? await prisma.additionalWorkLog.aggregate({
          where: { year: nextYear },
          _max: { sortOrder: true },
        })
      : null;
  const log = await prisma.additionalWorkLog.update({
    where: { id },
    data: {
      ...rest,
      year: nextYear,
      workDate,
      sortOrder:
        maxOrder === null
          ? undefined
          : (maxOrder._max.sortOrder ?? 0) + 1,
      clientId: clientId === undefined ? undefined : clientId || null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.ADDITIONAL_WORK_LOG,
    description: `Updated work log for "${log.clientName}" by ${log.personnel}`,
    entityId: log.id,
    entityLabel: log.clientName,
    entityPath: activityPaths.additionalWorkLog(),
  });

  return NextResponse.json(log);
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

  const existing = await prisma.additionalWorkLog.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.additionalWorkLog.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.ADDITIONAL_WORK_LOG,
    description: `Deleted work log for "${existing.clientName}" by ${existing.personnel}`,
    entityId: id,
    entityLabel: existing.clientName,
    entityPath: activityPaths.additionalWorkLog(),
  });

  return NextResponse.json({ success: true });
}
