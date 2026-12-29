import { auth } from "@/lib/auth";
import { isUserOnline } from "@/lib/chat";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await prisma.user.findMany({
    where: { id: { not: session.user.id } },
    select: {
      id: true,
      firstName: true,
      username: true,
      role: true,
      lastSeenAt: true,
    },
    orderBy: [{ firstName: "asc" }, { username: "asc" }],
  });

  const now = Date.now();
  return NextResponse.json(
    users.map((user) => ({
      ...user,
      online: isUserOnline(user.lastSeenAt, now),
    })),
  );
}
