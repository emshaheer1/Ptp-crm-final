import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { ActivityAction } from "@prisma/client";import { NextResponse } from "next/server";
import { z } from "zod";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const year = Number(searchParams.get("year") ?? new Date().getFullYear());
  const clientId = searchParams.get("clientId");
  if (!clientId) {
    return NextResponse.json({ error: "clientId is required" }, { status: 400 });
  }

  const [clients, marks] = await Promise.all([
    prisma.client.findMany({
      where: { id: clientId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.bookkeepingCalendarMark.findMany({
      where: {
        year,
        completed: true,
        clientId,
      },
      select: { clientId: true, month: true },
    }),
  ]);

  const completed = marks.map((mark) => `${mark.clientId}-${mark.month}`);

  return NextResponse.json({ year, clients, completed });
}

const toggleSchema = z.object({
  clientId: z.string().min(1),
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  completed: z.boolean(),
});

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { clientId, year, month, completed } = parsed.data;

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { name: true },
  });

  if (completed) {    await prisma.bookkeepingCalendarMark.upsert({
      where: { clientId_year_month: { clientId, year, month } },
      create: { clientId, year, month, completed: true },
      update: { completed: true },
    });
  } else {
    await prisma.bookkeepingCalendarMark.deleteMany({
      where: { clientId, year, month },
    });
  }

  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.BOOKKEEPING_CALENDAR,
    description: `${completed ? "Marked" : "Unmarked"} ${monthNames[month - 1]} ${year} bookkeeping as ${completed ? "completed" : "incomplete"} for "${client?.name ?? "client"}"`,
    entityId: clientId,
    entityLabel: client?.name,
    entityPath: activityPaths.bookkeepingCalendar(clientId),
    clientId,
  });

  return NextResponse.json({ success: true });
}