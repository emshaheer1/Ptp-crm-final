import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { getClientServiceScope, namedOrOwnedWhere } from "@/lib/diza-client-scope";
import { ActivityAction, BookkeepingSchedule } from "@prisma/client";import { NextResponse } from "next/server";
import { z } from "zod";

const recordSchema = z.object({
  clientName: z.string().min(1),
  clientId: z.string().optional().nullable(),
  schedule: z.nativeEnum(BookkeepingSchedule),
  dueDate: z.string().nullable().optional(),
  st1: z.number().optional(),
  villageTax: z.number().optional(),
  foodBeverageTax: z.number().optional(),
  restaurantTax: z.number().optional(),
  softDrinkTax: z.number().optional(),
});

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

  const records = await prisma.salesTaxRecord.findMany({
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

  const record = await prisma.salesTaxRecord.create({
    data: {
      clientName: parsed.data.clientName.trim(),
      clientId: parsed.data.clientId || null,
      schedule: parsed.data.schedule,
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
    entityPath: activityPaths.salesTaxGlobal(record.clientId),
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

  const existing = await prisma.salesTaxRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, dueDate, clientId, clientName, ...rest } = parsed.data;
  const record = await prisma.salesTaxRecord.update({
    where: { id },
    data: {
      ...rest,
      clientName: clientName?.trim(),
      clientId: clientId === undefined ? undefined : clientId || null,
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

  const existing = await prisma.salesTaxRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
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
