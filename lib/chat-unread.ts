import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type UnreadCountRow = {
  conversationId: string;
  unread: number | bigint;
};

function toCountMap(rows: UnreadCountRow[]) {
  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(row.conversationId, Number(row.unread));
  }
  return map;
}

/**
 * One grouped query for unread messages per conversation the user belongs to.
 * Matches the previous per-conversation `chatMessage.count` filters.
 */
export async function getUnreadChatCountsByConversation(
  userId: string,
  conversationIds?: string[],
): Promise<Map<string, number>> {
  if (conversationIds && conversationIds.length === 0) {
    return new Map();
  }

  const rows = conversationIds
    ? await prisma.$queryRaw<UnreadCountRow[]>`
        SELECT m."conversationId" AS "conversationId", COUNT(*)::int AS unread
        FROM "ChatMessage" m
        INNER JOIN "ChatParticipant" p
          ON p."conversationId" = m."conversationId"
         AND p."userId" = ${userId}
        WHERE m."senderId" <> ${userId}
          AND m."conversationId" IN (${Prisma.join(conversationIds)})
          AND (p."lastReadAt" IS NULL OR m."createdAt" > p."lastReadAt")
        GROUP BY m."conversationId"
      `
    : await prisma.$queryRaw<UnreadCountRow[]>`
        SELECT m."conversationId" AS "conversationId", COUNT(*)::int AS unread
        FROM "ChatMessage" m
        INNER JOIN "ChatParticipant" p
          ON p."conversationId" = m."conversationId"
         AND p."userId" = ${userId}
        WHERE m."senderId" <> ${userId}
          AND (p."lastReadAt" IS NULL OR m."createdAt" > p."lastReadAt")
        GROUP BY m."conversationId"
      `;

  return toCountMap(rows);
}

export async function getTotalUnreadChatCount(userId: string): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ unread: number | bigint }>>`
    SELECT COUNT(*)::int AS unread
    FROM "ChatMessage" m
    INNER JOIN "ChatParticipant" p
      ON p."conversationId" = m."conversationId"
     AND p."userId" = ${userId}
    WHERE m."senderId" <> ${userId}
      AND (p."lastReadAt" IS NULL OR m."createdAt" > p."lastReadAt")
  `;
  return Number(rows[0]?.unread ?? 0);
}
