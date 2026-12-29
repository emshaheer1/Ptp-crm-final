import { auth } from "@/lib/auth";
import { removeConversationFiles } from "@/lib/chat-files";
import { canManageChatGroups } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ChatConversationType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const renameSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

async function requireManagedConversation(conversationId: string, userId: string) {
  return prisma.chatConversation.findFirst({
    where: {
      id: conversationId,
      participants: { some: { userId } },
    },
    select: {
      id: true,
      type: true,
      name: true,
    },
  });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageChatGroups(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const parsed = renameSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a group name." }, { status: 400 });
  }

  const conversation = await requireManagedConversation(id, session.user.id);
  if (!conversation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (conversation.type !== ChatConversationType.GROUP) {
    return NextResponse.json({ error: "Only groups can be renamed" }, { status: 400 });
  }

  const updated = await prisma.chatConversation.update({
    where: { id },
    data: { name: parsed.data.name },
    select: { id: true, name: true },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageChatGroups(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const conversation = await requireManagedConversation(id, session.user.id);
  if (!conversation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.$transaction(async (tx) => {
    await tx.chatMessage.updateMany({
      where: { conversationId: id },
      data: { replyToId: null },
    });
    await tx.chatConversation.delete({ where: { id } });
  });
  await removeConversationFiles(id);

  return NextResponse.json({ success: true });
}
