import { messagePreview } from "@/lib/chat-file-types";

export const chatMessageInclude = {
  sender: {
    select: { id: true, firstName: true, username: true },
  },
  attachments: {
    select: {
      id: true,
      fileName: true,
      mimeType: true,
      sizeBytes: true,
    },
    orderBy: { createdAt: "asc" as const },
  },
  replyTo: {
    select: {
      id: true,
      body: true,
      senderId: true,
      deletedAt: true,
      sender: { select: { firstName: true } },
      attachments: {
        select: { fileName: true, mimeType: true },
      },
    },
  },
};

type ChatMessageRow = {
  id: string;
  body: string;
  createdAt: Date;
  senderId: string;
  forwarded: boolean;
  pinnedAt: Date | null;
  deletedAt: Date | null;
  sender: { id: string; firstName: string; username: string };
  attachments: Array<{
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  }>;
  replyTo: {
    id: string;
    body: string;
    senderId: string;
    deletedAt: Date | null;
    sender: { firstName: string };
    attachments: Array<{ fileName: string; mimeType: string }>;
  } | null;
};

export function mapChatMessage(message: ChatMessageRow, currentUserId: string) {
  const deleted = !!message.deletedAt;
  return {
    id: message.id,
    body: deleted ? "" : message.body,
    createdAt: message.createdAt,
    senderId: message.senderId,
    senderName: message.sender.firstName,
    senderUsername: message.sender.username,
    mine: message.senderId === currentUserId,
    forwarded: message.forwarded,
    pinned: !!message.pinnedAt,
    pinnedAt: message.pinnedAt,
    deleted,
    attachments: deleted ? [] : message.attachments,
    replyTo: message.replyTo
      ? {
          id: message.replyTo.id,
          body: message.replyTo.deletedAt
            ? "This message was deleted"
            : messagePreview(message.replyTo.body, message.replyTo.attachments),
          senderId: message.replyTo.senderId,
          senderName: message.replyTo.sender.firstName,
        }
      : null,
  };
}
