import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { recalculatePtoBlockTotals } from "@/lib/pto-block-totals";
import { prisma } from "@/lib/prisma";
import { canEditPtoSheet } from "@/lib/permissions";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const entrySchema = z.object({
  blockId: z.string(),
  ptoDate: z.string().optional(),
  hours: z.string().optional(),
  approvedBy: z.string().optional(),
  reason: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditPtoSheet(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = entrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const block = await prisma.ptoStaffBlock.findUnique({
    where: { id: parsed.data.blockId },
  });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  const maxOrder = await prisma.ptoEntry.aggregate({
    where: { blockId: block.id },
    _max: { sortOrder: true },
  });

  const entry = await prisma.ptoEntry.create({
    data: {
      blockId: block.id,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      ptoDate: parsed.data.ptoDate ?? "",
      hours: parsed.data.hours ?? "",
      approvedBy: parsed.data.approvedBy ?? "UM",
      reason: parsed.data.reason ?? "",
    },
  });

  await recalculatePtoBlockTotals(block.id);

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Added PTO entry for "${block.staffName}" on ${entry.ptoDate || "—"}`,
    entityId: entry.id,
    entityLabel: block.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json(entry, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditPtoSheet(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = entrySchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.ptoEntry.findUnique({
    where: { id: parsed.data.id },
    include: { block: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, blockId: _blockId, ...fields } = parsed.data;
  const entry = await prisma.ptoEntry.update({
    where: { id },
    data: fields,
  });

  await recalculatePtoBlockTotals(existing.blockId);

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Updated PTO entry for "${existing.block.staffName}"`,
    entityId: entry.id,
    entityLabel: existing.block.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json(entry);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditPtoSheet(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.ptoEntry.findUnique({
    where: { id },
    include: { block: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.ptoEntry.delete({ where: { id } });
  await recalculatePtoBlockTotals(existing.blockId);

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Deleted PTO entry for "${existing.block.staffName}"`,
    entityId: id,
    entityLabel: existing.block.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json({ success: true });
}
