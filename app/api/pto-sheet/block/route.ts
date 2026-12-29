import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canEditPtoSheet } from "@/lib/permissions";
import { recalculatePtoBlockTotals } from "@/lib/pto-block-totals";
import { DEFAULT_PTO_YEAR, isPtoYear } from "@/lib/pto-sheet";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const blockSchema = z.object({
  year: z.number().int().refine(isPtoYear).optional(),
  staffName: z.string().min(1),
  employeeEmail: z.string().optional(),
  effectiveDate: z.string().optional(),
  totalHoursMax: z.string().optional(),
  totalApplied: z.string().optional(),
  remaining: z.string().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditPtoSheet(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = blockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const year = parsed.data.year ?? DEFAULT_PTO_YEAR;
  const maxOrder = await prisma.ptoStaffBlock.aggregate({
    where: { year },
    _max: { sortOrder: true },
  });

  const block = await prisma.ptoStaffBlock.create({
    data: {
      year,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      staffName: parsed.data.staffName,
      employeeEmail: parsed.data.employeeEmail ?? "",
      effectiveDate: parsed.data.effectiveDate ?? `01/01/${year}`,
      totalHoursMax: parsed.data.totalHoursMax ?? "56",
      totalApplied: parsed.data.totalApplied ?? "0",
      remaining: parsed.data.remaining ?? "56",
    },
    include: { entries: true },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Added PTO block for "${block.staffName}" (${year})`,
    entityId: block.id,
    entityLabel: block.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json(block, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditPtoSheet(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = blockSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.ptoStaffBlock.findUnique({ where: { id: parsed.data.id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, totalApplied: _totalApplied, remaining: _remaining, ...fields } =
    parsed.data;
  await prisma.ptoStaffBlock.update({
    where: { id },
    data: fields,
  });

  // Always derive applied/remaining from table hours (and updated max if changed).
  const block = await recalculatePtoBlockTotals(id);
  if (!block) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Updated PTO block for "${block.staffName}"`,
    entityId: block.id,
    entityLabel: block.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json(block);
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

  const existing = await prisma.ptoStaffBlock.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.ptoStaffBlock.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Deleted PTO block for "${existing.staffName}"`,
    entityId: id,
    entityLabel: existing.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json({ success: true });
}
