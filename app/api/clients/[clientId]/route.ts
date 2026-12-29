import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { clientListSelect, clientProfileSelect } from "@/lib/clients-data";
import { clientProfileWriteSchema, clientWriteData } from "@/lib/client-write";
import { invalidateClientsCache } from "@/lib/invalidate-cache";
import { notifyNotificationsUpdated } from "@/lib/notification-events";
import { reassignDizaServiceRecords } from "@/lib/diza-client-scope";
import { removeClientDocuments } from "@/lib/client-documents";
import { purgeClientOwnedData } from "@/lib/purge-client-data";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import { ActivityAction, ClientStatus, WorkHistoryActionType } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

export async function GET(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { clientId } = await params;
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: clientProfileSelect,
  });

  if (!client) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(client);
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const body = await request.json();
  const existing = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, category: true, status: true, name: true },
  });
  if (!existing) {
    return NextResponse.json(
      { error: "Client not found. The list may be out of date — refresh the page." },
      { status: 404 },
    );
  }

  const isProfileWrite =
    body &&
    typeof body === "object" &&
    ("category" in body || "enabledServices" in body || "extraFields" in body);

  if (isProfileWrite) {
    const full = clientProfileWriteSchema.safeParse(body);
    if (!full.success) {
      return NextResponse.json(
        { error: full.error.issues[0]?.message ?? "Invalid client details" },
        { status: 400 },
      );
    }
    if (existing.category === "DIZA" && full.data.category !== "DIZA") {
      return NextResponse.json(
        { error: "Diza client type cannot be changed" },
        { status: 400 },
      );
    }

    const client = await prisma.client.update({
      where: { id: clientId },
      data: clientWriteData(full.data),
      select: { ...clientListSelect, ...clientProfileSelect },
    });

    await logActivity(session.user, {
      action: ActivityAction.UPDATE,
      module: ACTIVITY_MODULES.CLIENTS,
      description: `Updated client "${client.name}"`,
      entityId: client.id,
      entityLabel: client.name,
      entityPath: activityPaths.clients(client.id),
      clientId: client.id,
    });

    invalidateClientsCache(client.category);
    return NextResponse.json(client);
  }

  const simple = z
    .object({
      name: z.string().min(1).optional(),
      email: z.string().email().optional().or(z.literal("")),
      phone: z.string().optional(),
      status: z.nativeEnum(ClientStatus).optional(),
    })
    .safeParse(body);

  if (!simple.success) {
    return NextResponse.json(
      { error: simple.error.issues[0]?.message ?? "Invalid client details" },
      { status: 400 },
    );
  }

  const client = await prisma.client.update({
    where: { id: clientId },
    data: {
      ...simple.data,
      email: simple.data.email === "" ? null : simple.data.email,
    },
    select: { ...clientListSelect, ...clientProfileSelect },
  });

  const statusChanged =
    simple.data.status != null && simple.data.status !== existing.status;

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: statusChanged
      ? `Changed client "${client.name}" status from ${existing.status} to ${client.status}`
      : `Updated client "${client.name}"`,
    entityId: client.id,
    entityLabel: client.name,
    entityPath: activityPaths.clients(client.id),
    clientId: client.id,
    workHistory: statusChanged
      ? {
          actionType: WorkHistoryActionType.STATUS_CHANGED,
          actionDescription: "Changed client status",
          metadata: { from: existing.status, to: client.status },
        }
      : undefined,
  });

  invalidateClientsCache(client.category);
  return NextResponse.json(client);
}

export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const existing = await prisma.client.findUnique({
    where: { id: clientId },
    select: { name: true, category: true },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (existing.category === "DIZA") {
    await reassignDizaServiceRecords(clientId);
  }
  const documents = await prisma.clientDocument.findMany({
    where: { clientId },
    select: { storageKey: true },
  });
  await purgeClientOwnedData(clientId, existing.name);
  await prisma.client.delete({ where: { id: clientId } });
  await removeClientDocuments(documents.map((document) => document.storageKey));
  notifyNotificationsUpdated();

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: `Deleted client "${existing.name}"`,
    entityId: clientId,
    entityLabel: existing.name,
    entityPath: activityPaths.clients(clientId),
    clientId,
  });

  invalidateClientsCache();
  return NextResponse.json({ success: true });
}
