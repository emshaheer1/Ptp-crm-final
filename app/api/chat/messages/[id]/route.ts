import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { experimental_taintUniqueValue } from "react";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const actionSchema = z.object({
  action: z.enum(["pin", "unpin", "delete"]),
});

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = actionSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  }

  const message = await prisma.chatMessage.findUnique({
    where: { id },
    include: {
      conversation: {
        include: {
          participants: { select: { userId: true } },
        },
      },
    },
  });

  if (!message) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const isParticipant = message.conversation.participants.some(
    (p) => p.userId === session.user.id,
  );
  if (!isParticipant) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (parsed.data.action === "delete") {
    if (message.senderId !== session.user.id) {
      return NextResponse.json({ error: "Only the sender can delete" }, { status: 403 });
    }
    const updated = await prisma.chatMessage.update({
      where: { id },
      data: { deletedAt: new Date(), pinnedAt: null },
    });
    return NextResponse.json({
      id: updated.id,
      deleted: true,
      pinned: false,
    });
  }

  if (parsed.data.action === "pin") {
    const updated = await prisma.chatMessage.update({
      where: { id },
      data: { pinnedAt: new Date() },
    });
    return NextResponse.json({
      id: updated.id,
      pinned: true,
      pinnedAt: updated.pinnedAt,
    });
  }

  const updated = await prisma.chatMessage.update({
    where: { id },
    data: { pinnedAt: null },
  });
  return NextResponse.json({
    id: updated.id,
    pinned: false,
    pinnedAt: null,
  });
}
