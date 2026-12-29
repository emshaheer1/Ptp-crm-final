import { auth } from "@/lib/auth";
import { getDashboardOverviewData } from "@/lib/dashboard-overview";
import { resolveSessionUserId } from "@/lib/session-user";
import { Role } from "@prisma/client";
import { NextResponse } from "next/server";

const noStoreHeaders = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  try {
    const overview = await getDashboardOverviewData({
      userId,
      role: session.user.role as Role,
      firstName: session.user.firstName,
    });
    return NextResponse.json(overview, { headers: noStoreHeaders });
  } catch (error) {
    console.error("Dashboard overview failed:", error);
    return NextResponse.json({ error: "Dashboard failed to load" }, { status: 500 });
  }
}
