import { ActivityAction, Role } from "@prisma/client";
import { NextResponse } from "next/server";
import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ clientId: string; noteId: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId, noteId } = await params;
  const note = await prisma.clientNote.findFirst({
    where: { id: noteId, clientId },
    select: { id: true, authorId: true, client: { select: { name: true } } },
  });
  if (!note) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const canModerate = session.user.role === Role.ADMIN || session.user.role === Role.MANAGER;
  if (!canModerate && note.authorId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.clientNote.delete({ where: { id: note.id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: `Removed a note for "${note.client.name}"`,
    entityId: note.id,
    entityLabel: note.client.name,
    entityPath: activityPaths.clients(clientId),
    clientId,
  });

  return NextResponse.json({ ok: true });
}
