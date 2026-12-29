import { NextResponse } from "next/server";
import { z } from "zod";
import { WorkHistoryActionType } from "@prisma/client";
import { invalidClearPinResponse, readJsonBody } from "@/lib/clear-pin";
import { requireMyWorkUser } from "@/lib/my-work-server";
import { prisma } from "@/lib/prisma";
import { logWorkHistory } from "@/lib/work-history";

const createSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  content: z.string().trim().min(1, "Content is required").max(20000),
  isPinned: z.boolean().optional(),
  clientId: z.string().min(1).optional().or(z.literal("")).or(z.null()),
});

export async function GET(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const pinned = searchParams.get("pinned");
  const sort = searchParams.get("sort") === "oldest" ? "asc" : "desc";

  const notes = await prisma.personalNote.findMany({
    where: {
      userId: authResult.userId,
      ...(pinned === "true" ? { isPinned: true } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { content: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { client: { select: { id: true, name: true } } },
    orderBy: [{ isPinned: "desc" }, { updatedAt: sort }],
  });

  return NextResponse.json(notes);
}

export async function POST(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid note" },
      { status: 400 },
    );
  }

  const clientId = parsed.data.clientId || null;
  if (clientId) {
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true },
    });
    if (!client) {
      return NextResponse.json({ error: "Client not found" }, { status: 404 });
    }
  }

  const note = await prisma.personalNote.create({
    data: {
      userId: authResult.userId,
      title: parsed.data.title,
      content: parsed.data.content,
      isPinned: parsed.data.isPinned ?? false,
      clientId,
    },
    include: { client: { select: { id: true, name: true } } },
  });

  await logWorkHistory(
    { id: authResult.userId, username: authResult.session.user.username },
    {
      actionType: WorkHistoryActionType.NOTES,
      actionDescription: note.client
        ? "Added a note to"
        : "Added a note",
      entityType: note.client ? "client" : "personal-note",
      entityId: note.client?.id ?? note.id,
      entityName: note.client?.name ?? note.title,
      entityPath: "/my-work/notes",
    },
  );

  return NextResponse.json(note, { status: 201 });
}

export async function DELETE(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const body = await readJsonBody(request);
  const pinError = invalidClearPinResponse(body.pin);
  if (pinError) return pinError;

  await prisma.personalNote.deleteMany({
    where: { userId: authResult.userId },
  });

  return NextResponse.json({ success: true });
}
