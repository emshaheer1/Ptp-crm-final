import { auth } from "@/lib/auth";
import { maybeSyncDeadlineNotifications } from "@/lib/notification-sync";
import { countUnreadPageNotifications } from "@/lib/page-notifications";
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

  try {
    void maybeSyncDeadlineNotifications();
  } catch (error) {
    console.error("Failed to sync deadline notifications:", error);
  }

  const count = await countUnreadPageNotifications(userId);

  return NextResponse.json({ count });
}
