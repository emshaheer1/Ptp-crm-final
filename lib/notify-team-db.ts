import { TEAM_NOTIFY_TYPE } from "@/lib/notify-team";
import { prisma } from "@/lib/prisma";

export async function countUnreadTeamNotifications(userId: string) {
  const rows = await prisma.$queryRaw<Array<{ count: bigint }>>`
    SELECT COUNT(*)::bigint AS count
    FROM "Notification"
    WHERE "userId" = ${userId}
      AND read = false
      AND type::text = ${TEAM_NOTIFY_TYPE}
  `;
  return Number(rows[0]?.count ?? 0);
}

export async function listTeamNotifications(userId: string) {
  return prisma.$queryRaw<
    Array<{
      id: string;
      type: string;
      title: string;
      message: string;
      read: boolean;
      createdAt: Date;
      notifyClientId: string | null;
      pagePath: string | null;
    }>
  >`
    SELECT id, type::text AS type, title, message, read, "createdAt",
           "notifyClientId", "pagePath"
    FROM "Notification"
    WHERE "userId" = ${userId}
      AND type::text = ${TEAM_NOTIFY_TYPE}
    ORDER BY "createdAt" DESC
  `;
}

export async function createTeamNotification(input: {
  recipientId: string;
  title: string;
  message: string;
  notifyClientId?: string | null;
  pagePath?: string | null;
  senderName?: string | null;
  documentLabel?: string | null;
  clientName?: string | null;
}) {
  const id = crypto.randomUUID();
  await prisma.$executeRaw`
    INSERT INTO "Notification" (
      id, "userId", type, title, message, read, "createdAt",
      "notifyClientId", "pagePath", "senderName", "documentLabel", "clientName"
    )
    VALUES (
      ${id},
      ${input.recipientId},
      CAST(${TEAM_NOTIFY_TYPE} AS "NotificationType"),
      ${input.title},
      ${input.message},
      false,
      NOW(),
      ${input.notifyClientId ?? null},
      ${input.pagePath ?? null},
      ${input.senderName ?? null},
      ${input.documentLabel ?? null},
      ${input.clientName ?? null}
    )
  `;
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      type: string;
      title: string;
      message: string;
      read: boolean;
      createdAt: Date;
      notifyClientId: string | null;
      pagePath: string | null;
    }>
  >`
    SELECT id, type::text AS type, title, message, read, "createdAt",
           "notifyClientId", "pagePath"
    FROM "Notification"
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0];
}

export async function markAllTeamNotificationsRead(userId: string) {
  await prisma.$executeRaw`
    UPDATE "Notification"
    SET read = true
    WHERE "userId" = ${userId}
      AND read = false
      AND type::text = ${TEAM_NOTIFY_TYPE}
  `;
}

export async function clearTeamNotifications(userId: string) {
  await prisma.$executeRaw`
    DELETE FROM "Notification"
    WHERE "userId" = ${userId}
      AND type::text = ${TEAM_NOTIFY_TYPE}
  `;
}

export async function markTeamNotificationRead(id: string, userId: string, read: boolean) {
  await prisma.$executeRaw`
    UPDATE "Notification"
    SET read = ${read}
    WHERE id = ${id}
      AND "userId" = ${userId}
      AND type::text = ${TEAM_NOTIFY_TYPE}
  `;
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      type: string;
      title: string;
      message: string;
      read: boolean;
      createdAt: Date;
      notifyClientId: string | null;
      pagePath: string | null;
    }>
  >`
    SELECT id, type::text AS type, title, message, read, "createdAt",
           "notifyClientId", "pagePath"
    FROM "Notification"
    WHERE id = ${id}
      AND "userId" = ${userId}
      AND type::text = ${TEAM_NOTIFY_TYPE}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function findTeamNotificationMeta(id: string) {
  const rows = await prisma.$queryRaw<
    Array<{ id: string; userId: string; type: string }>
  >`
    SELECT id, "userId", type::text AS type
    FROM "Notification"
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] ?? null;
}
