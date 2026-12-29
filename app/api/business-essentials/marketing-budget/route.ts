import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import {
  createMarketingBudget,
  deleteMarketingBudget,
  findMarketingBudget,
  listMarketingBudgets,
  updateMarketingBudget,
} from "@/lib/marketing-budget-db";
import { canAccessBusinessEssentialsPage } from "@/lib/permissions";
import { scheduleDeadlineSync } from "@/lib/notification-sync";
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

  const records = await listMarketingBudgets();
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

  const record = await createMarketingBudget({
    category: parsed.data.category.trim(),
    softwareName: parsed.data.softwareName.trim(),
    billingFrequency: parsed.data.billingFrequency,
    monthlyCost: parsed.data.monthlyCost,
    renewalDate: parsed.data.renewalDate
      ? new Date(parsed.data.renewalDate)
      : null,
    status: parsed.data.status,
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.MARKETING_BUDGET,
    description: `Created marketing budget "${record.softwareName}" (${record.category}, $${record.monthlyCost})`,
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

  const existing = await findMarketingBudget(parsed.data.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, ...fields } = parsed.data;
  const record = await updateMarketingBudget(id, {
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
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.MARKETING_BUDGET,
    description: `Updated marketing budget "${record?.softwareName ?? existing.softwareName}"`,
    entityId: id,
    entityLabel: record?.softwareName ?? existing.softwareName,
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

  const existing = await findMarketingBudget(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await deleteMarketingBudget(id);

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.MARKETING_BUDGET,
    description: `Deleted marketing budget "${existing.softwareName}"`,
    entityId: id,
    entityLabel: existing.softwareName,
    entityPath: activityPaths.budgetSubscription(),
  });

  return NextResponse.json({ success: true });
}
