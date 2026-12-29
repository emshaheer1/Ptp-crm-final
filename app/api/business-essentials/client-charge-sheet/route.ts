import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canAccessBusinessEssentialsPage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const recordSchema = z.object({
  service: z.string().min(1),
  description: z.string().optional(),
  frequency: z.string().optional(),
  startingFee: z.string().optional(),
});

export async function GET() {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/client-charge-sheet",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const records = await prisma.clientChargeSheet.findMany({
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json(records);
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/client-charge-sheet",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const maxOrder = await prisma.clientChargeSheet.aggregate({
    _max: { sortOrder: true },
  });

  const record = await prisma.clientChargeSheet.create({
    data: {
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      service: parsed.data.service.trim(),
      description: parsed.data.description?.trim() ?? "",
      frequency: parsed.data.frequency?.trim() ?? "",
      startingFee: parsed.data.startingFee?.trim() ?? "",
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.CLIENT_CHARGE_SHEET,
    description: `Created charge sheet service "${record.service}"`,
    entityId: record.id,
    entityLabel: record.service,
    entityPath: activityPaths.clientChargeSheet(),
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/client-charge-sheet",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = recordSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.clientChargeSheet.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, ...fields } = parsed.data;
  const record = await prisma.clientChargeSheet.update({
    where: { id },
    data: {
      ...(fields.service !== undefined ? { service: fields.service.trim() } : {}),
      ...(fields.description !== undefined
        ? { description: fields.description.trim() }
        : {}),
      ...(fields.frequency !== undefined ? { frequency: fields.frequency.trim() } : {}),
      ...(fields.startingFee !== undefined
        ? { startingFee: fields.startingFee.trim() }
        : {}),
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.CLIENT_CHARGE_SHEET,
    description: `Updated charge sheet service "${record.service}"`,
    entityId: record.id,
    entityLabel: record.service,
    entityPath: activityPaths.clientChargeSheet(),
  });

  return NextResponse.json(record);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/client-charge-sheet",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = typeof body.id === "string" ? body.id : null;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.clientChargeSheet.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.clientChargeSheet.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.CLIENT_CHARGE_SHEET,
    description: `Deleted charge sheet service "${existing.service}"`,
    entityId: id,
    entityLabel: existing.service,
    entityPath: activityPaths.clientChargeSheet(),
  });

  return NextResponse.json({ success: true });
}
