import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ clientId: string }> };

const MAX_NOTE_LENGTH = 4000;

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { clientId } = await params;
  const notes = await prisma.clientNote.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      body: true,
      authorId: true,
      authorName: true,
      authorRole: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    notes.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
  );
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, name: true },
  });
  if (!client) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const payload = (await request.json().catch(() => null)) as { body?: unknown } | null;
  const body = typeof payload?.body === "string" ? payload.body.trim() : "";
  if (!body) {
    return NextResponse.json({ error: "Write a note before saving." }, { status: 400 });
  }
  if (body.length > MAX_NOTE_LENGTH) {
    return NextResponse.json({ error: "Note is too long." }, { status: 400 });
  }

  const note = await prisma.clientNote.create({
    data: {
      clientId,
      body,
      authorId: session.user.id,
      authorName: session.user.firstName || session.user.username,
      authorRole: session.user.role,
    },
    select: {
      id: true,
      body: true,
      authorId: true,
      authorName: true,
      authorRole: true,
      createdAt: true,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: `Saved a note for "${client.name}"`,
    entityId: note.id,
    entityLabel: client.name,
    entityPath: activityPaths.clients(clientId),
    clientId,
  });

  return NextResponse.json({ ...note, createdAt: note.createdAt.toISOString() }, { status: 201 });
}
