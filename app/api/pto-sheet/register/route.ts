import { auth } from "@/lib/auth";
import { canEditPtoSheet } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  DEFAULT_PTO_YEAR,
  employeePtoEmail,
  isPtoYear,
  isValidPtoRegisterHours,
  PTO_APPROVER_USERNAMES,
  ptoStaffBelongsToUser,
} from "@/lib/pto-sheet";
import { NotificationType, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const registerSchema = z.object({
  year: z.number().int().refine(isPtoYear).optional(),
  staffName: z.string().min(1),
  employeeEmail: z.string().email().optional().or(z.literal("")),
  ptoDate: z.string().min(1),
  hours: z.string().min(1).refine(isValidPtoRegisterHours, {
    message: "Hours must be at least 4 and in half-day increments (4, 8, 12, 16…).",
  }),
  reason: z.string().min(1),
  approverName: z.enum(["Anjali", "Rafiq", "Usama"]),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const year = parsed.data.year ?? DEFAULT_PTO_YEAR;
  let staffName = parsed.data.staffName.trim();
  let employeeEmail =
    parsed.data.employeeEmail?.trim() || employeePtoEmail(session.user.username);

  // Employees can only register PTO for their own sheet.
  if (session.user.role === Role.EMPLOYEE && !canEditPtoSheet(session.user.role)) {
    const matchingBlocks = await prisma.ptoStaffBlock.findMany({
      where: { year },
      select: { staffName: true, employeeEmail: true },
    });
    const own = matchingBlocks.find((block) =>
      ptoStaffBelongsToUser(block.staffName, session.user.firstName),
    );

    if (!own) {
      return NextResponse.json(
        { error: "No PTO sheet found for your account." },
        { status: 403 },
      );
    }

    if (!ptoStaffBelongsToUser(staffName, session.user.firstName)) {
      return NextResponse.json(
        { error: "You can only register PTO for your own sheet." },
        { status: 403 },
      );
    }

    staffName = own.staffName;
    employeeEmail = own.employeeEmail?.trim() || employeeEmail;
  }

  const ptoRequest = await prisma.ptoRequest.create({
    data: {
      year,
      staffName,
      employeeEmail,
      requesterName: session.user.firstName,
      requesterEmail: session.user.username,
      ptoDate: parsed.data.ptoDate,
      hours: parsed.data.hours,
      reason: parsed.data.reason,
      approverName: parsed.data.approverName,
    },
  });

  const approverUsername =
    PTO_APPROVER_USERNAMES[parsed.data.approverName];
  const approverUser = await prisma.user.findFirst({
    where: {
      OR: [
        { username: { equals: approverUsername, mode: "insensitive" } },
        { email: { equals: `${approverUsername}@pta.local`, mode: "insensitive" } },
      ],
    },
    select: { id: true },
  });

  if (approverUser?.id) {
    await prisma.notification.create({
      data: {
        userId: approverUser.id,
        type: NotificationType.PTO_DENIED,
        title: "New PTO Request",
        message: `${staffName} submitted a PTO request for ${parsed.data.ptoDate} (${parsed.data.hours} hours).`,
        read: false,
        pagePath: "/pto-request",
      },
    });
  }

  return NextResponse.json({ request: ptoRequest }, { status: 201 });
}
