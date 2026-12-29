import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import {
  belongsToClientScope,
  getClientServiceScope,
  namedOrOwnedWhere,
} from "@/lib/diza-client-scope";
import { notFoundForScope } from "@/lib/record-scope";
import { ActivityAction, BookkeepingSchedule } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

const schema = z.object({
  clientName: z.string().min(1).optional(),
  schedule: z.nativeEnum(BookkeepingSchedule).optional(),
  dueDate: z.string().optional().nullable(),
  st1: z.number().optional(),
  villageTax: z.number().optional(),
  foodBeverageTax: z.number().optional(),
  restaurantTax: z.number().optional(),
  softDrinkTax: z.number().optional(),
});

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const records = await prisma.salesTaxRecord.findMany({
    where: namedOrOwnedWhere(scope),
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
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { name: true },
  });
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const record = await prisma.salesTaxRecord.create({
    data: {
      clientId,
      clientName: parsed.data.clientName?.trim() || client.name,
      schedule: parsed.data.schedule ?? BookkeepingSchedule.MONTHLY,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
      st1: parsed.data.st1 ?? 0,
      villageTax: parsed.data.villageTax ?? 0,
      foodBeverageTax: parsed.data.foodBeverageTax ?? 0,
      restaurantTax: parsed.data.restaurantTax ?? 0,
      softDrinkTax: parsed.data.softDrinkTax ?? 0,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.SALES_TAX,
    description: `Created sales tax record for "${record.clientName}" (${record.schedule})`,
    entityId: record.id,
    entityLabel: record.clientName,
    entityPath: activityPaths.salesTaxClient(clientId),
    clientId,
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const body = await request.json();
  const parsed = schema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const existing = await prisma.salesTaxRecord.findUnique({ where: { id: parsed.data.id } });
  if (
    !existing ||
    !(
      belongsToClientScope(existing.clientId, scope) ||
      (!existing.clientId &&
        scope.names.some(
          (name) => name.trim().toLowerCase() === existing.clientName.trim().toLowerCase(),
        ))
    )
  ) {
    return notFoundForScope();
  }

  const { id, dueDate, clientName, ...rest } = parsed.data;
  const record = await prisma.salesTaxRecord.update({
    where: { id },
    data: {
      ...rest,
      clientName: clientName?.trim(),
      dueDate:
        dueDate === undefined
          ? undefined
          : dueDate
            ? new Date(dueDate)
            : null,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.SALES_TAX,
    description: `Updated sales tax record for "${record.clientName}" (${record.schedule})`,
    entityId: record.id,
    entityLabel: record.clientName,
    entityPath: activityPaths.salesTaxGlobal(record.clientId),
    clientId: record.clientId,
  });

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
  const existing = await prisma.salesTaxRecord.findUnique({ where: { id } });
  if (
    !existing ||
    !(
      belongsToClientScope(existing.clientId, scope) ||
      (!existing.clientId &&
        scope.names.some(
          (name) => name.trim().toLowerCase() === existing.clientName.trim().toLowerCase(),
        ))
    )
  ) {
    return notFoundForScope();
  }

  await prisma.salesTaxRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.SALES_TAX,
    description: `Deleted sales tax record for "${existing.clientName}"`,
    entityId: id,
    entityLabel: existing.clientName,
    entityPath: activityPaths.salesTaxGlobal(existing.clientId),
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
