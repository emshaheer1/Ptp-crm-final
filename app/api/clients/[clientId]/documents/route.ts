import { randomUUID } from "crypto";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import {
  assertPdfSize,
  cleanPdfName,
  isPdfUpload,
  saveClientDocument,
} from "@/lib/client-documents";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ clientId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { clientId } = await params;
  const documents = await prisma.clientDocument.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      fileName: true,
      sizeBytes: true,
      uploadedByName: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    documents.map((item) => ({ ...item, createdAt: item.createdAt.toISOString() })),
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

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF to upload." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  try {
    assertPdfSize(bytes.length);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "PDF is too large." },
      { status: 400 },
    );
  }
  if (!isPdfUpload({ name: file.name, type: file.type, bytes })) {
    return NextResponse.json({ error: "Only PDF documents can be uploaded." }, { status: 400 });
  }

  const fileName = cleanPdfName(file.name);
  const storageKey = `${clientId}/${randomUUID()}.pdf`;
  await saveClientDocument(storageKey, bytes);

  const document = await prisma.clientDocument.create({
    data: {
      clientId,
      fileName,
      storageKey,
      sizeBytes: bytes.length,
      uploadedById: session.user.id,
      uploadedByName: session.user.firstName || session.user.username,
    },
    select: {
      id: true,
      fileName: true,
      sizeBytes: true,
      uploadedByName: true,
      createdAt: true,
    },
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: `Uploaded document "${fileName}" for "${client.name}"`,
    entityId: document.id,
    entityLabel: fileName,
    entityPath: activityPaths.clients(clientId),
    clientId,
  });

  return NextResponse.json(
    { ...document, createdAt: document.createdAt.toISOString() },
    { status: 201 },
  );
}
