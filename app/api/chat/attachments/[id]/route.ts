import { auth } from "@/lib/auth";
import { readChatFile } from "@/lib/chat-files";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

function contentDisposition(fileName: string, inline: boolean) {
  const ascii = fileName.replace(/[^\w.\- ()]/g, "_").slice(0, 120) || "file";
  const encoded = encodeURIComponent(fileName);
  return `${inline ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const attachment = await prisma.chatAttachment.findUnique({
    where: { id },
    include: {
      message: {
        select: {
          deletedAt: true,
          conversationId: true,
        },
      },
    },
  });

  if (!attachment || attachment.message.deletedAt) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const membership = await prisma.chatParticipant.findUnique({
    where: {
      conversationId_userId: {
        conversationId: attachment.message.conversationId,
        userId: session.user.id,
      },
    },
    select: { id: true },
  });
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const bytes = await readChatFile(attachment.storageKey);
  if (!bytes) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const inline = attachment.mimeType.startsWith("image/");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": attachment.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": contentDisposition(attachment.fileName, inline),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
