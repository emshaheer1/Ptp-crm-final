import { auth } from "@/lib/auth";
import { CHAT_MESSAGE_PAGE_SIZE } from "@/lib/chat";
import { CHAT_MAX_FILE_BYTES, CHAT_MAX_FILES } from "@/lib/chat-file-types";
import {
  inspectChatUpload,
  readChatFile,
  removeChatFiles,
  saveChatFile,
} from "@/lib/chat-files";
import { chatMessageInclude, mapChatMessage } from "@/lib/chat-message";
import { prisma } from "@/lib/prisma";
import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

async function assertParticipant(conversationId: string, userId: string) {
  return prisma.chatParticipant.findUnique({
    where: {
      conversationId_userId: { conversationId, userId },
    },
  });
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const membership = await assertParticipant(id, session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const after = searchParams.get("after");
  const before = searchParams.get("before");
  const afterDate = after ? new Date(after) : null;
  const beforeDate = before ? new Date(before) : null;
  const markRead = searchParams.get("markRead") === "1";
  const newer =
    afterDate && !Number.isNaN(afterDate.getTime()) ? afterDate : null;
  const older =
    beforeDate && !Number.isNaN(beforeDate.getTime()) ? beforeDate : null;

  const messageInclude = chatMessageInclude;

  const [rows, peers, pinnedRows] = await Promise.all([
    prisma.chatMessage.findMany({
      where: {
        conversationId: id,
        ...(newer ? { createdAt: { gt: newer } } : {}),
        ...(older ? { createdAt: { lt: older } } : {}),
      },
      orderBy: { createdAt: newer && !older ? "asc" : "desc" },
      take: CHAT_MESSAGE_PAGE_SIZE,
      include: messageInclude,
    }),
    prisma.chatParticipant.findMany({
      where: {
        conversationId: id,
        userId: { not: session.user.id },
      },
      select: { userId: true, lastReadAt: true },
    }),
    newer || older
      ? Promise.resolve([])
      : prisma.chatMessage.findMany({
          where: {
            conversationId: id,
            pinnedAt: { not: null },
            deletedAt: null,
          },
          orderBy: { pinnedAt: "desc" },
          take: 5,
          include: messageInclude,
        }),
  ]);

  const messages =
    newer && !older ? rows : [...rows].reverse();

  if (markRead && !older) {
    await prisma.chatParticipant.update({
      where: {
        conversationId_userId: {
          conversationId: id,
          userId: session.user.id,
        },
      },
      data: { lastReadAt: new Date() },
    });
  }

  return NextResponse.json({
    messages: messages.map((message) => mapChatMessage(message, session.user.id)),
    peerReadAts: peers.map((p) => ({
      userId: p.userId,
      lastReadAt: p.lastReadAt,
    })),
    hasMoreOlder: !newer && rows.length === CHAT_MESSAGE_PAGE_SIZE,
    pinned: pinnedRows.map((m) => mapChatMessage(m, session.user.id)),
  });
}

const sendSchema = z
  .object({
    body: z.string().trim().max(4000).optional().default(""),
    replyToId: z.string().optional(),
    forwarded: z.boolean().optional(),
    forwardFromMessageId: z.string().optional(),
  })
  .refine((data) => data.body.length > 0 || !!data.forwardFromMessageId, {
    message: "Message is empty",
  });

function touchConversation(conversationId: string, userId: string, now: Date) {
  void Promise.all([
    prisma.chatConversation.update({
      where: { id: conversationId },
      data: { updatedAt: now },
    }),
    prisma.chatParticipant.update({
      where: {
        conversationId_userId: { conversationId, userId },
      },
      data: { lastReadAt: now },
    }),
  ]).catch(() => {});
}

async function copyForwardedAttachments(
  sourceMessageId: string,
  targetMessageId: string,
  targetConversationId: string,
  userId: string,
) {
  const source = await prisma.chatMessage.findUnique({
    where: { id: sourceMessageId },
    include: {
      attachments: true,
      conversation: { select: { participants: { select: { userId: true } } } },
    },
  });
  if (!source || source.deletedAt) return false;
  const allowed = source.conversation.participants.some((p) => p.userId === userId);
  if (!allowed || source.attachments.length === 0) return false;

  const written: string[] = [];
  try {
    for (const attachment of source.attachments) {
      const bytes = await readChatFile(attachment.storageKey);
      if (!bytes) continue;
      const ext = attachment.storageKey.split(".").pop() || "bin";
      const storageKey = `${targetConversationId}/${targetMessageId}/${randomBytes(9).toString("hex")}.${ext}`;
      await saveChatFile(storageKey, bytes);
      written.push(storageKey);
      await prisma.chatAttachment.create({
        data: {
          messageId: targetMessageId,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          sizeBytes: attachment.sizeBytes,
          storageKey,
        },
      });
    }
  } catch (error) {
    await removeChatFiles(written);
    throw error;
  }
  return written.length > 0;
}

async function loadMappedMessage(messageId: string, userId: string) {
  const message = await prisma.chatMessage.findUniqueOrThrow({
    where: { id: messageId },
    include: chatMessageInclude,
  });
  return mapChatMessage(message, userId);
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const membership = await assertParticipant(id, session.user.id);
  if (!membership) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    return sendMultipart(request, id, session.user.id);
  }

  const parsed = sendSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Message is empty" }, { status: 400 });
  }

  if (parsed.data.replyToId) {
    const replyTarget = await prisma.chatMessage.findFirst({
      where: { id: parsed.data.replyToId, conversationId: id },
      select: { id: true },
    });
    if (!replyTarget) {
      return NextResponse.json({ error: "Invalid reply target" }, { status: 400 });
    }
  }

  const now = new Date();
  const message = await prisma.chatMessage.create({
    data: {
      conversationId: id,
      senderId: session.user.id,
      body: parsed.data.body,
      replyToId: parsed.data.replyToId || null,
      forwarded: parsed.data.forwarded ?? false,
      createdAt: now,
    },
    select: { id: true },
  });

  if (parsed.data.forwardFromMessageId) {
    const copied = await copyForwardedAttachments(
      parsed.data.forwardFromMessageId,
      message.id,
      id,
      session.user.id,
    );
    if (!copied && !parsed.data.body) {
      await prisma.chatMessage.delete({ where: { id: message.id } });
      return NextResponse.json({ error: "Message is empty" }, { status: 400 });
    }
  }

  await touchConversation(id, session.user.id, now);
  return NextResponse.json(await loadMappedMessage(message.id, session.user.id), {
    status: 201,
  });
}

async function sendMultipart(request: Request, conversationId: string, userId: string) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Could not read the attachment." }, { status: 400 });
  }

  const body = String(form.get("body") ?? "").trim().slice(0, 4000);
  const replyToId = String(form.get("replyToId") ?? "").trim();
  const files = form.getAll("files").filter((item): item is File => {
    return (
      typeof item !== "string" &&
      typeof item.arrayBuffer === "function" &&
      "name" in item &&
      typeof item.name === "string"
    );
  });

  if (!body && files.length === 0) {
    return NextResponse.json({ error: "Message is empty" }, { status: 400 });
  }
  if (files.length > CHAT_MAX_FILES) {
    return NextResponse.json(
      { error: `You can attach up to ${CHAT_MAX_FILES} files.` },
      { status: 400 },
    );
  }

  if (replyToId) {
    const replyTarget = await prisma.chatMessage.findFirst({
      where: { id: replyToId, conversationId },
      select: { id: true },
    });
    if (!replyTarget) {
      return NextResponse.json({ error: "Invalid reply target" }, { status: 400 });
    }
  }

  const prepared: Array<{ fileName: string; mimeType: string; ext: string; bytes: Buffer }> = [];
  for (const file of files) {
    if (file.size > CHAT_MAX_FILE_BYTES) {
      return NextResponse.json({ error: "Each file must be 15 MB or smaller." }, { status: 400 });
    }
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.length === 0 || bytes.length > CHAT_MAX_FILE_BYTES) {
      return NextResponse.json({ error: "Each file must be 15 MB or smaller." }, { status: 400 });
    }
    try {
      prepared.push({ ...inspectChatUpload({ name: file.name, type: file.type, bytes }), bytes });
    } catch (error) {
      const message = error instanceof Error ? error.message : "That file is not allowed.";
      return NextResponse.json({ error: message }, { status: 400 });
    }
  }

  const now = new Date();
  const message = await prisma.chatMessage.create({
    data: {
      conversationId,
      senderId: userId,
      body,
      replyToId: replyToId || null,
      createdAt: now,
    },
    select: { id: true },
  });

  const written: string[] = [];
  try {
    for (const file of prepared) {
      const storageKey = `${conversationId}/${message.id}/${randomBytes(9).toString("hex")}.${file.ext}`;
      await saveChatFile(storageKey, file.bytes);
      written.push(storageKey);
      await prisma.chatAttachment.create({
        data: {
          messageId: message.id,
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: file.bytes.length,
          storageKey,
        },
      });
    }
  } catch {
    await removeChatFiles(written);
    await prisma.chatMessage.delete({ where: { id: message.id } }).catch(() => {});
    return NextResponse.json({ error: "Could not save the attachment." }, { status: 500 });
  }

  await touchConversation(conversationId, userId, now);
  return NextResponse.json(await loadMappedMessage(message.id, userId), { status: 201 });
}
