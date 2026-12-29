import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import {
  belongsToClientScope,
  getClientServiceScope,
} from "@/lib/diza-client-scope";
import { notFoundForScope } from "@/lib/record-scope";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
import {
  ActivityAction,
  PaySchedule,
  PayrollStatus,
} from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

const schema = z.object({
  paySchedule: z.nativeEnum(PaySchedule),
  dueDate: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  status: z.nativeEnum(PayrollStatus).optional(),
  taxWithdrawalDate: z.string().nullable().optional(),
  ilWithholding: z.number().optional(),
  federal941944943: z.number().optional(),
});

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const records = await prisma.payrollTaxRecord.findMany({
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

  const record = await prisma.payrollTaxRecord.create({
    data: {
      clientId,
      paySchedule: parsed.data.paySchedule,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      description: parsed.data.description,
      status: parsed.data.status ?? PayrollStatus.NOT_STARTED,
      taxWithdrawalDate: parsed.data.taxWithdrawalDate
        ? new Date(parsed.data.taxWithdrawalDate)
        : null,
      ilWithholding: parsed.data.ilWithholding ?? 0,
      federal941944943: parsed.data.federal941944943 ?? 0,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.PAYROLL_TAX,
    description: `Created payroll tax record for "${client?.name ?? clientId}" (${record.paySchedule})`,
    entityId: record.id,
    entityLabel: client?.name,
    entityPath: activityPaths.payrollTax(clientId),
    clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  const parsed = schema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.payrollTaxRecord.findUnique({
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
    parsed.data.description === undefined &&
    parsed.data.taxWithdrawalDate === undefined &&
    parsed.data.ilWithholding === undefined &&
    parsed.data.federal941944943 === undefined;

  if (!canEditClientData(session.user.role) && !isStatusOnly) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, dueDate, description, taxWithdrawalDate, ...rest } =
    parsed.data;
  const record = await prisma.payrollTaxRecord.update({
    where: { id },
    data: {
      ...rest,
      dueDate:
        dueDate === undefined ? undefined : dueDate ? new Date(dueDate) : null,
      description: description === undefined ? undefined : description,
      taxWithdrawalDate:
        taxWithdrawalDate === undefined
          ? undefined
          : taxWithdrawalDate
            ? new Date(taxWithdrawalDate)
            : null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.PAYROLL_TAX,
    description: `Updated payroll tax record for "${existing.client.name}" (status: ${record.status})`,
    entityId: record.id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.payrollTax(existing.clientId),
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
  const existing = await prisma.payrollTaxRecord.findUnique({
    where: { id },
    include: { client: { select: { name: true } } },
  });
  if (!existing || !belongsToClientScope(existing.clientId, scope)) {
    return notFoundForScope();
  }

  await prisma.payrollTaxRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.PAYROLL_TAX,
    description: `Deleted payroll tax record for "${existing.client.name}"`,
    entityId: id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.payrollTax(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
