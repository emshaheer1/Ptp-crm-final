import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session-user";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const users = await prisma.user.findMany({
    where: { id: { not: userId } },
    select: {
      id: true,
      firstName: true,
      username: true,
      role: true,
    },
    orderBy: [{ firstName: "asc" }, { username: "asc" }],
  });

  return NextResponse.json(users);
}
