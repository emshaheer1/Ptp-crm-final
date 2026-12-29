import { auth } from "@/lib/auth";
import { directConversationKey, isUserOnline } from "@/lib/chat";
import { messagePreview } from "@/lib/chat-file-types";
import { getUnreadChatCountsByConversation } from "@/lib/chat-unread";
import { canManageChatGroups } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ChatConversationType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

function conversationTitle(
  conversation: {
    type: ChatConversationType;
    name: string | null;
    participants: Array<{
      userId: string;
      user: { id: string; firstName: string; username: string; lastSeenAt: Date | null };
    }>;
  },
  currentUserId: string,
) {
  if (conversation.type === ChatConversationType.GROUP) {
    return conversation.name?.trim() || "Group";
  }
  const peer = conversation.participants.find((p) => p.userId !== currentUserId)?.user;
  return peer?.firstName || peer?.username || "Chat";
}

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const memberships = await prisma.chatParticipant.findMany({
    where: { userId: session.user.id },
    select: {
      lastReadAt: true,
      conversation: {
        include: {
          participants: {
            include: {
              user: {
                select: {
                  id: true,
                  firstName: true,
                  username: true,
                  role: true,
                  lastSeenAt: true,
                },
              },
            },
          },
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
            include: {
              sender: { select: { id: true, firstName: true } },
              attachments: { select: { fileName: true, mimeType: true } },
            },
          },
        },
      },
    },
    orderBy: {
      conversation: { updatedAt: "desc" },
    },
  });

  const now = Date.now();
  const unreadByConversation = await getUnreadChatCountsByConversation(
    session.user.id,
    memberships.map((membership) => membership.conversation.id),
  );

  const conversations = memberships.map((membership) => {
    const conversation = membership.conversation;
    const lastMessage = conversation.messages[0] ?? null;
    const unreadCount = unreadByConversation.get(conversation.id) ?? 0;

    const peer =
      conversation.type === ChatConversationType.DIRECT
        ? conversation.participants.find((p) => p.userId !== session.user.id)?.user ?? null
        : null;

    return {
      id: conversation.id,
      type: conversation.type,
      name: conversationTitle(conversation, session.user.id),
      groupName: conversation.name,
      updatedAt: conversation.updatedAt,
      unreadCount,
      lastMessage: lastMessage
        ? {
            id: lastMessage.id,
            body: lastMessage.deletedAt ? "" : lastMessage.body,
            preview: lastMessage.deletedAt
              ? "This message was deleted"
              : messagePreview(lastMessage.body, lastMessage.attachments),
            createdAt: lastMessage.createdAt,
            senderId: lastMessage.senderId,
            senderName: lastMessage.sender.firstName,
          }
        : null,
      peer: peer
        ? {
            id: peer.id,
            firstName: peer.firstName,
            username: peer.username,
            role: peer.role,
            online: isUserOnline(peer.lastSeenAt, now),
            lastSeenAt: peer.lastSeenAt,
          }
        : null,
      members: conversation.participants.map((p) => ({
        id: p.user.id,
        firstName: p.user.firstName,
        username: p.user.username,
        role: p.user.role,
        online: isUserOnline(p.user.lastSeenAt, now),
      })),
      memberCount: conversation.participants.length,
    };
  });

  conversations.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  return NextResponse.json({ conversations });
}

const createSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("DIRECT"),
    userId: z.string().min(1),
  }),
  z.object({
    type: z.literal("GROUP"),
    name: z.string().trim().min(1).max(80),
    memberIds: z.array(z.string().min(1)).min(1),
  }),
]);

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.type === "DIRECT") {
    if (parsed.data.userId === session.user.id) {
      return NextResponse.json({ error: "Cannot chat with yourself" }, { status: 400 });
    }

    const peer = await prisma.user.findUnique({
      where: { id: parsed.data.userId },
      select: { id: true },
    });
    if (!peer) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const directKey = directConversationKey(session.user.id, parsed.data.userId);
    const existing = await prisma.chatConversation.findUnique({
      where: { directKey },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ id: existing.id, created: false });
    }

    const conversation = await prisma.chatConversation.create({
      data: {
        type: ChatConversationType.DIRECT,
        createdById: session.user.id,
        directKey,
        participants: {
          create: [
            { userId: session.user.id, lastReadAt: new Date() },
            { userId: parsed.data.userId },
          ],
        },
      },
      select: { id: true },
    });

    return NextResponse.json({ id: conversation.id, created: true }, { status: 201 });
  }

  if (!canManageChatGroups(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const uniqueMemberIds = Array.from(
    new Set(parsed.data.memberIds.filter((id) => id !== session.user.id)),
  );
  if (uniqueMemberIds.length === 0) {
    return NextResponse.json(
      { error: "Add at least one other member to the group" },
      { status: 400 },
    );
  }

  const members = await prisma.user.findMany({
    where: { id: { in: uniqueMemberIds } },
    select: { id: true },
  });
  if (members.length !== uniqueMemberIds.length) {
    return NextResponse.json({ error: "One or more members were not found" }, { status: 400 });
  }

  const conversation = await prisma.chatConversation.create({
    data: {
      type: ChatConversationType.GROUP,
      name: parsed.data.name,
      createdById: session.user.id,
      participants: {
        create: [
          { userId: session.user.id, lastReadAt: new Date() },
          ...uniqueMemberIds.map((userId) => ({ userId })),
        ],
      },
    },
    select: { id: true },
  });

  return NextResponse.json({ id: conversation.id, created: true }, { status: 201 });
}
