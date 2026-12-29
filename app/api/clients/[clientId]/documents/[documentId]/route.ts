import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { readClientDocument, removeClientDocuments } from "@/lib/client-documents";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ clientId: string; documentId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { clientId, documentId } = await params;
  const document = await prisma.clientDocument.findFirst({
    where: { id: documentId, clientId },
  });
  if (!document) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const bytes = await readClientDocument(document.storageKey);
  if (!bytes) return NextResponse.json({ error: "File missing" }, { status: 404 });

  const fileName = document.fileName.replace(/["\r\n]/g, "");
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId, documentId } = await params;
  const document = await prisma.clientDocument.findFirst({
    where: { id: documentId, clientId },
    include: { client: { select: { name: true } } },
  });
  if (!document) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.clientDocument.delete({ where: { id: document.id } });
  await removeClientDocuments([document.storageKey]);

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: `Removed document "${document.fileName}" for "${document.client.name}"`,
    entityId: document.id,
    entityLabel: document.fileName,
    entityPath: activityPaths.clients(clientId),
    clientId,
  });

  return NextResponse.json({ success: true });
}
