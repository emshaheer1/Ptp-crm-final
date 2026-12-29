import { auth } from "@/lib/auth";
import { chatMessageInclude, mapChatMessage } from "@/lib/chat-message";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Params = { params: Promise<{ id: string }> };

function encodeEvent(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const membership = await prisma.chatParticipant.findUnique({
    where: {
      conversationId_userId: { conversationId: id, userId: session.user.id },
    },
    select: { userId: true },
  });
  if (!membership) {
    return new Response("Forbidden", { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const afterParam = searchParams.get("after");
  const parsedAfter = afterParam ? new Date(afterParam) : null;
  let afterDate =
    parsedAfter && !Number.isNaN(parsedAfter.getTime()) ? parsedAfter : new Date();

  const encoder = new TextEncoder();
  const started = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(encodeEvent(event, data)));
      };

      send("ready", { ok: true });

      try {
        while (Date.now() - started < 55_000) {
          if (request.signal.aborted) break;

          const [messages, peers] = await Promise.all([
            prisma.chatMessage.findMany({
              where: {
                conversationId: id,
                createdAt: { gt: afterDate },
              },
              orderBy: { createdAt: "asc" },
              take: 50,
              include: chatMessageInclude,
            }),
            prisma.chatParticipant.findMany({
              where: {
                conversationId: id,
                userId: { not: session.user.id },
              },
              select: { userId: true, lastReadAt: true },
            }),
          ]);

          if (messages.length > 0) {
            afterDate = messages[messages.length - 1]?.createdAt ?? afterDate;
            send("messages", {
              messages: messages.map((message) =>
                mapChatMessage(message, session.user.id),
              ),
            });
          }

          send("receipts", {
            peerReadAts: peers.map((p) => ({
              userId: p.userId,
              lastReadAt: p.lastReadAt,
            })),
          });

          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
      } catch {
        // Client disconnected or query aborted.
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      }
    },
    cancel() {
      request.signal.dispatchEvent(new Event("abort"));
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
