import { bindPathToClient } from "@/lib/source-page-path";
import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import {
  formatTeamNotifyMessage,
  isNotifyTeamMessageKey,
  notifyTeamMessageLabel,
  parseTeamNotifyMessage,
  TEAM_NOTIFY_TYPE,
} from "@/lib/notify-team";
import {
  clearTeamNotifications,
  createTeamNotification,
  findTeamNotificationMeta,
  listTeamNotifications,
  markAllTeamNotificationsRead,
  markTeamNotificationRead,
} from "@/lib/notify-team-db";
import { invalidClearPinResponse } from "@/lib/clear-pin";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session-user";
import { canClearLists } from "@/lib/permissions";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const sendSchema = z.object({
  recipientId: z.string().min(1),
  messageKey: z.string().min(1),
  documentLabel: z.string().min(1),
  fieldLabel: z.string().optional(),
  clientId: z.string().min(1),
  clientName: z.string().min(1),
  pagePath: z.string().min(1),
});

function serializeTeamNotify(record: {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
  notifyClientId?: string | null;
  pagePath?: string | null;
}) {
  const parsed = parseTeamNotifyMessage(record.message);
  const pagePath = record.pagePath || parsed.pagePath;
  const notifyClientId = record.notifyClientId || null;
  return {
    id: record.id,
    type: record.type,
    title: record.title,
    message: record.message,
    read: record.read,
    createdAt: record.createdAt,
    senderName: parsed.senderName,
    documentLabel: parsed.documentLabel,
    clientName: parsed.clientName,
    notifyClientId,
    pagePath: pagePath ? bindPathToClient(pagePath, notifyClientId) : null,
  };
}

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const notifications = await listTeamNotifications(userId);
  return NextResponse.json(notifications.map(serializeTeamNotify), {
    headers: jsonCacheHeaders(),
  });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const senderId = await resolveSessionUserId(session.user);
  if (!senderId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const parsed = sendSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (!isNotifyTeamMessageKey(parsed.data.messageKey)) {
    return NextResponse.json({ error: "Invalid message" }, { status: 400 });
  }

  if (parsed.data.recipientId === senderId) {
    return NextResponse.json({ error: "Select another team member" }, { status: 400 });
  }

  const recipient = await prisma.user.findUnique({
    where: { id: parsed.data.recipientId },
    select: { id: true, firstName: true },
  });
  if (!recipient) {
    return NextResponse.json({ error: "Recipient not found" }, { status: 404 });
  }

  const client = await prisma.client.findUnique({
    where: { id: parsed.data.clientId },
    select: { id: true, name: true },
  });
  if (!client) {
    return NextResponse.json({ error: "Select a client" }, { status: 400 });
  }
  const clientName = client.name;

  const senderName = session.user.firstName || session.user.username || "A teammate";
  const documentLabel = parsed.data.documentLabel.trim();
  const messageLabel = notifyTeamMessageLabel(parsed.data.messageKey);
  const pagePath = bindPathToClient(parsed.data.pagePath?.trim() || "/", client.id);

  const notification = await createTeamNotification({
    recipientId: recipient.id,
    title: messageLabel,
    message: formatTeamNotifyMessage({
      senderName,
      documentLabel,
      clientName,
      messageLabel,
      pagePath,
    }),
    notifyClientId: client.id,
    pagePath,
    senderName,
    documentLabel,
    clientName,
  });

  if (!notification) {
    return NextResponse.json({ error: "Failed to send notification" }, { status: 500 });
  }

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.TEAM_NOTIFY,
    description: `Sent "${messageLabel}" to ${recipient.firstName} for ${documentLabel} (${clientName})`,
    entityId: notification.id,
    entityLabel: `${messageLabel} · ${clientName}`,
    entityPath: pagePath,
    clientId: client.id,
  });

  return NextResponse.json(serializeTeamNotify(notification), { status: 201 });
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

  if (clearAll) {
    if (!canClearLists(session.user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const pinError = invalidClearPinResponse(pin);
    if (pinError) return pinError;
    await clearTeamNotifications(userId);
    return NextResponse.json({ success: true });
  }

  if (markAllRead) {
    await markAllTeamNotificationsRead(userId);
    return NextResponse.json({ success: true });
  }

  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await findTeamNotificationMeta(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (existing.userId !== userId || existing.type !== TEAM_NOTIFY_TYPE) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await markTeamNotificationRead(id, userId, read ?? true);
  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(serializeTeamNotify(updated));
}
