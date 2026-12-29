import { auth } from "@/lib/auth";
import { invalidClearPinResponse } from "@/lib/clear-pin";
import { DEADLINE_NOTIFICATION_TYPES } from "@/lib/notification-routes";
import { maybeSyncDeadlineNotifications } from "@/lib/notification-sync";
import { listPageNotifications, pageNotificationWhere } from "@/lib/page-notifications";
import { canClearLists } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session-user";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  void maybeSyncDeadlineNotifications();

  const notifications = await listPageNotifications(userId);

  return NextResponse.json(notifications, {
    headers: { "Cache-Control": "private, no-store, no-cache, must-revalidate" },
  });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { id, read, markAllRead, clearAll, pin } = await request.json();
  const pageFilter = {
    userId,
    type: { in: DEADLINE_NOTIFICATION_TYPES },
  };

  if (clearAll) {
    if (!canClearLists(session.user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pinError = invalidClearPinResponse(pin);
    if (pinError) return pinError;
    await prisma.notification.updateMany({
      where: { ...pageFilter, cleared: false },
      data: { cleared: true, read: true },
    });
    return NextResponse.json({ success: true });
  }

  if (markAllRead) {
    await prisma.notification.updateMany({
      where: { ...pageNotificationWhere(userId), read: false },
      data: { read: true },
    });
    return NextResponse.json({ success: true });
  }

  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const notification = await prisma.notification.findUnique({ where: { id } });
  if (!notification) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (notification.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.notification.update({
    where: { id },
    data: { read: read ?? true },
  });

  return NextResponse.json(updated);
}
