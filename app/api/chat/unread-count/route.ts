import { auth } from "@/lib/auth";
import { getTotalUnreadChatCount } from "@/lib/chat-unread";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const unread = await getTotalUnreadChatCount(session.user.id);
  return NextResponse.json({ count: unread });
}
