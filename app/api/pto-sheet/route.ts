import { auth } from "@/lib/auth";
import { canEditPtoSheet } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { parsePtoYear, ptoStaffBelongsToUser } from "@/lib/pto-sheet";
import { Role } from "@prisma/client";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const year = parsePtoYear(url.searchParams.get("year"));
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const blocks = await prisma.ptoStaffBlock.findMany({
    where: { year },
    include: { entries: { orderBy: { sortOrder: "asc" } } },
    orderBy: { sortOrder: "asc" },
  });

  const isEmployee = session.user.role === Role.EMPLOYEE;
  const visibleBlocks =
    isEmployee && !canEditPtoSheet(session.user.role)
      ? blocks.filter((block) =>
          ptoStaffBelongsToUser(block.staffName, session.user.firstName),
        )
      : blocks;

  return NextResponse.json({
    blocks: visibleBlocks,
    canEdit: canEditPtoSheet(session.user.role),
  });
}
