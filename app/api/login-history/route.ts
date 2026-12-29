import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canViewLoginHistory } from "@/lib/permissions";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user || !canViewLoginHistory(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const sessions = await prisma.loginSession.findMany({
    include: {
      user: { select: { firstName: true, username: true, role: true } },
    },
    orderBy: { loginAt: "desc" },
    take: 100,
  });

  return NextResponse.json(sessions);
}
