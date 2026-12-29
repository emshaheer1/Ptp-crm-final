import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canManagePtoRequests } from "@/lib/permissions";
import { ptoApproverNameForUser } from "@/lib/pto-sheet";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManagePtoRequests(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const approverName = ptoApproverNameForUser(session.user);
  if (!approverName) {
    return NextResponse.json({ count: 0 });
  }

  const count = await prisma.ptoRequest.count({
    where: { status: "PENDING", approverName },
  });

  return NextResponse.json({ count });
}
