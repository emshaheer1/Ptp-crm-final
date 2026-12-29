import { auth } from "@/lib/auth";
import { countUnreadTeamNotifications } from "@/lib/notify-team-db";
import { resolveSessionUserId } from "@/lib/session-user";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ count: 0 });
  }

  const count = await countUnreadTeamNotifications(userId);
  return NextResponse.json({ count });
}
