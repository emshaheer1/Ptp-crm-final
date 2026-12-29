import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManagePtoRequests } from "@/lib/permissions";
import {
  computePtoBlockTotals,
  isPtoApproverForRequest,
} from "@/lib/pto-sheet";
import { ActivityAction, NotificationType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const decisionSchema = z.object({
  decision: z.enum(["APPROVED", "DENIED"]),
});

type Params = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const ptoRequest = await prisma.ptoRequest.findUnique({
    where: { id },
  });
  if (!ptoRequest) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const requesterUsername = session.user.username.toLowerCase();
  const isAssignedApprover = isPtoApproverForRequest(
    session.user,
    ptoRequest.approverName,
  );
  const canView = canManagePtoRequests(session.user)
    ? isAssignedApprover
    : ptoRequest.requesterEmail.toLowerCase() === requesterUsername ||
      ptoRequest.employeeEmail.toLowerCase() === requesterUsername;

  if (!canView) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ request: ptoRequest }, { status: 200 });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePtoRequests(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = decisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { id } = await params;
  const existing = await prisma.ptoRequest.findUnique({
    where: { id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!isPtoApproverForRequest(session.user, existing.approverName)) {
    return NextResponse.json(
      { error: "Only the selected approver can decide this request." },
      { status: 403 },
    );
  }

  if (existing.status !== "PENDING") {
    return NextResponse.json({ error: "Already decided" }, { status: 409 });
  }

  if (parsed.data.decision === "DENIED") {
    const updated = await prisma.ptoRequest.update({
      where: { id: existing.id },
      data: {
        status: "DENIED",
        decidedByEmail: session.user.username,
        decidedAt: new Date(),
      },
    });

    const employeeUser = await prisma.user.findFirst({
      where: {
        email: { equals: existing.employeeEmail, mode: "insensitive" },
      },
      select: { id: true },
    });

    if (employeeUser?.id) {
      await prisma.notification.create({
        data: {
          userId: employeeUser.id,
          type: NotificationType.PTO_DENIED,
          title: "PTO Request Denied",
          message: "That your PTO request has been Denied",
          read: false,
        },
      });
    }

    await logActivity(session.user, {
      action: ActivityAction.UPDATE,
      module: ACTIVITY_MODULES.PTO_SHEET,
      description: `Denied PTO request for "${existing.staffName}"`,
      entityId: existing.id,
      entityLabel: existing.staffName,
      entityPath: activityPaths.ptoSheet(),
    });

    return NextResponse.json({ request: updated }, { status: 200 });
  }

  const result = await prisma.$transaction(async (tx) => {
    const maxBlockOrder = await tx.ptoStaffBlock.aggregate({
      where: { year: existing.year },
      _max: { sortOrder: true },
    });

    let block = await tx.ptoStaffBlock.findFirst({
      where: {
        year: existing.year,
        staffName: { equals: existing.staffName, mode: "insensitive" },
      },
    });

    if (!block) {
      block = await tx.ptoStaffBlock.create({
        data: {
          year: existing.year,
          sortOrder: (maxBlockOrder._max.sortOrder ?? 0) + 1,
          staffName: existing.staffName,
          employeeEmail: existing.employeeEmail,
          effectiveDate: `01/01/${existing.year}`,
        },
      });
    } else if (existing.employeeEmail) {
      block = await tx.ptoStaffBlock.update({
        where: { id: block.id },
        data: { employeeEmail: existing.employeeEmail },
      });
    }

    const maxEntryOrder = await tx.ptoEntry.aggregate({
      where: { blockId: block.id },
      _max: { sortOrder: true },
    });

    const entry = await tx.ptoEntry.create({
      data: {
        blockId: block.id,
        sortOrder: (maxEntryOrder._max.sortOrder ?? 0) + 1,
        ptoDate: existing.ptoDate,
        hours: existing.hours,
        approvedBy: existing.approverName,
        reason: existing.reason,
      },
    });

    const entries = await tx.ptoEntry.findMany({
      where: { blockId: block.id },
      select: { hours: true },
    });

    const totals = computePtoBlockTotals(
      block.totalHoursMax,
      entries.map((e) => e.hours),
    );

    const updatedBlock = await tx.ptoStaffBlock.update({
      where: { id: block.id },
      data: totals,
    });

    const updatedRequest = await tx.ptoRequest.update({
      where: { id: existing.id },
      data: {
        status: "APPROVED",
        decidedByEmail: session.user.username,
        decidedAt: new Date(),
      },
    });

    return { entry, updatedBlock, updatedRequest };
  });

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.PTO_SHEET,
    description: `Approved PTO request for "${existing.staffName}"`,
    entityId: existing.id,
    entityLabel: existing.staffName,
    entityPath: activityPaths.ptoSheet(),
  });

  return NextResponse.json(result, { status: 200 });
}

