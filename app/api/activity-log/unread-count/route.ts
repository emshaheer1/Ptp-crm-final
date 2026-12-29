import { auth } from "@/lib/auth";
import { getActivityLogUnreadCount } from "@/lib/activity-log";
import { canViewActivityLog } from "@/lib/permissions";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user || !canViewActivityLog(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const count = await getActivityLogUnreadCount(session.user);
  return NextResponse.json({ count });
}
