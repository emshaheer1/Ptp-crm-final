import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { getCachedClientsList } from "@/lib/cached-queries";
import { clientListSelect, getClientsList } from "@/lib/clients-data";
import { clientProfileWriteSchema, clientWriteData } from "@/lib/client-write";
import { invalidateClientsCache } from "@/lib/invalidate-cache";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import { ActivityAction, ClientCategory } from "@prisma/client";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim();
  const category = searchParams.get("category") as ClientCategory | null;
  const validCategory =
    category && Object.values(ClientCategory).includes(category) ? category : undefined;

  if (!search) {
    const clients = await getCachedClientsList(validCategory);
    return NextResponse.json(clients, { headers: jsonCacheHeaders() });
  }

  const clients = await prisma.client.findMany({
    where: {
      ...(validCategory ? { category: validCategory } : {}),
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { companyName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
      ],
    },
    select: clientListSelect,
    orderBy: { name: "asc" },
    take: 10,
  });

  return NextResponse.json(clients, { headers: jsonCacheHeaders() });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = clientProfileWriteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid client details" },
      { status: 400 },
    );
  }
  if (parsed.data.category === "DIZA") {
    return NextResponse.json(
      { error: "Choose Individual or Business" },
      { status: 400 },
    );
  }

  let client;
  try {
    client = await prisma.client.create({
      data: clientWriteData(parsed.data),
      select: clientListSelect,
    });
  } catch (error) {
    console.error("Create client failed:", error);
    return NextResponse.json({ error: "Could not create client." }, { status: 500 });
  }

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.CLIENTS,
    description: `Created client "${client.name}" (${client.category})`,
    entityId: client.id,
    entityLabel: client.name,
    entityPath: activityPaths.clients(client.id),
    clientId: client.id,
  });

  invalidateClientsCache(client.category);

  return NextResponse.json(client, { status: 201 });
}
