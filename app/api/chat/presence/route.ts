import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: { lastSeenAt: new Date() },
    select: { id: true, lastSeenAt: true },
  });

  return NextResponse.json({ ok: true, lastSeenAt: user.lastSeenAt });
}
