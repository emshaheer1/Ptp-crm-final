import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canAccessBusinessEssentialsPage } from "@/lib/permissions";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
import { prisma } from "@/lib/prisma";
import {
  ActivityAction,
  BudgetBillingFrequency,
  BudgetSubscriptionStatus,
} from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const recordSchema = z.object({
  category: z.string().min(1),
  softwareName: z.string().min(1),
  billingFrequency: z.nativeEnum(BudgetBillingFrequency),
  monthlyCost: z.number().finite().min(0),
  renewalDate: z.string().nullable().optional(),
  status: z.nativeEnum(BudgetSubscriptionStatus),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/budget-subscription",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const records = await prisma.budgetSubscription.findMany({
    orderBy: [{ renewalDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(records);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/budget-subscription",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const record = await prisma.budgetSubscription.create({
    data: {
      category: parsed.data.category.trim(),
      softwareName: parsed.data.softwareName.trim(),
      billingFrequency: parsed.data.billingFrequency,
      monthlyCost: parsed.data.monthlyCost,
      renewalDate: parsed.data.renewalDate
        ? new Date(parsed.data.renewalDate)
        : null,
      status: parsed.data.status,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.BUDGET_SUBSCRIPTION,
    description: `Created budget subscription "${record.softwareName}" (${record.category}, $${record.monthlyCost})`,
    entityId: record.id,
    entityLabel: record.softwareName,
    entityPath: activityPaths.budgetSubscription(),
  });

  scheduleDeadlineSync();
  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/budget-subscription",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.budgetSubscription.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, ...fields } = parsed.data;
  const record = await prisma.budgetSubscription.update({
    where: { id },
    data: {
      ...(fields.category !== undefined
        ? { category: fields.category.trim() }
        : {}),
      ...(fields.softwareName !== undefined
        ? { softwareName: fields.softwareName.trim() }
        : {}),
      ...(fields.billingFrequency !== undefined
        ? { billingFrequency: fields.billingFrequency }
        : {}),
      ...(fields.monthlyCost !== undefined
        ? { monthlyCost: fields.monthlyCost }
        : {}),
      ...(fields.renewalDate !== undefined
        ? {
            renewalDate: fields.renewalDate
              ? new Date(fields.renewalDate)
              : null,
          }
        : {}),
      ...(fields.status !== undefined ? { status: fields.status } : {}),
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.BUDGET_SUBSCRIPTION,
    description: `Updated budget subscription "${record.softwareName}"`,
    entityId: record.id,
    entityLabel: record.softwareName,
    entityPath: activityPaths.budgetSubscription(),
  });

  scheduleDeadlineSync();
  return NextResponse.json(record);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/budget-subscription",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = typeof body.id === "string" ? body.id : null;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.budgetSubscription.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.budgetSubscription.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.BUDGET_SUBSCRIPTION,
    description: `Deleted budget subscription "${existing.softwareName}"`,
    entityId: id,
    entityLabel: existing.softwareName,
    entityPath: activityPaths.budgetSubscription(),
  });

  return NextResponse.json({ success: true });
}
