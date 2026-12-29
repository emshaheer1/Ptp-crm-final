import { auth } from "@/lib/auth";
import { canManageChatGroups } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ChatConversationType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const membersSchema = z.object({
  memberIds: z.array(z.string().min(1)).min(1),
});

async function assertParticipant(conversationId: string, userId: string) {
  return prisma.chatParticipant.findUnique({
    where: {
      conversationId_userId: { conversationId, userId },
    },
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canManageChatGroups(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const parsed = membersSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const conversation = await prisma.chatConversation.findUnique({
    where: { id },
    select: {
      id: true,
      type: true,
      participants: { select: { userId: true } },
    },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (conversation.type !== ChatConversationType.GROUP) {
    return NextResponse.json({ error: "Only groups can have members added" }, { status: 400 });
  }

  const membership = await assertParticipant(id, session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const existingIds = new Set(conversation.participants.map((p) => p.userId));
  const toAdd = Array.from(new Set(parsed.data.memberIds)).filter(
    (userId) => userId !== session.user.id && !existingIds.has(userId),
  );

  if (toAdd.length === 0) {
    return NextResponse.json({ added: 0 });
  }

  const users = await prisma.user.findMany({
    where: { id: { in: toAdd } },
    select: { id: true },
  });
  if (users.length !== toAdd.length) {
    return NextResponse.json({ error: "One or more members were not found" }, { status: 400 });
  }

  await prisma.$transaction([
    prisma.chatParticipant.createMany({
      data: toAdd.map((userId) => ({ conversationId: id, userId })),
    }),
    prisma.chatConversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    }),
  ]);

  return NextResponse.json({ added: toAdd.length });
}
