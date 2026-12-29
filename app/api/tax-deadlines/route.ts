import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";

import { prisma } from "@/lib/prisma";

import { canEditClientData } from "@/lib/permissions";

import { maybeSyncDeadlineNotifications, scheduleDeadlineSync } from "@/lib/notification-sync";
import { ActivityAction, TaxDeadlineStatus } from "@prisma/client";
import { addDays } from "date-fns";

import { NextResponse } from "next/server";

import { z } from "zod";



export async function GET(request: Request) {

  const session = await auth();

  if (!session?.user) {

    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  }

  void maybeSyncDeadlineNotifications();

  const { searchParams } = new URL(request.url);

  const upcoming = searchParams.get("upcoming") === "true";

  const clientId = searchParams.get("clientId");



  const deadlines = await prisma.taxDeadline.findMany({

    where: {

      ...(clientId ? { clientId } : {}),

      ...(upcoming

        ? {

            dueDate: { lte: addDays(new Date(), 30) },

            status: { not: TaxDeadlineStatus.FILED },

          }

        : {}),

    },

    include: { client: { select: { id: true, name: true } } },

    orderBy: { dueDate: "asc" },

  });



  return NextResponse.json(deadlines);

}



const deadlineSchema = z.object({

  clientId: z.string().min(1),

  taxType: z.string().min(1),

  dueDate: z.string().min(1),

  notes: z.string().optional(),

  status: z.nativeEnum(TaxDeadlineStatus).optional(),

});



export async function POST(request: Request) {

  const session = await auth();

  if (!session?.user || !canEditClientData(session.user.role)) {

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  }



  const body = await request.json();

  const parsed = deadlineSchema.safeParse(body);

  if (!parsed.success) {

    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  }



  const deadline = await prisma.taxDeadline.create({

    data: {

      clientId: parsed.data.clientId,

      taxType: parsed.data.taxType,

      dueDate: new Date(parsed.data.dueDate),

      notes: parsed.data.notes,

      status: parsed.data.status ?? TaxDeadlineStatus.UPCOMING,

    },

    include: { client: { select: { name: true } } },

  });



  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.TAX_DEADLINES,
    description: `Created tax deadline "${deadline.taxType}" for ${deadline.client.name} due ${deadline.dueDate.toLocaleDateString()}`,
    entityId: deadline.id,
    entityLabel: deadline.client.name,
    entityPath: activityPaths.taxDeadlines(deadline.clientId),
    clientId: deadline.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(deadline, { status: 201 });

}



export async function PATCH(request: Request) {

  const session = await auth();

  if (!session?.user || !canEditClientData(session.user.role)) {

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  }



  const body = await request.json();

  const parsed = deadlineSchema

    .partial()

    .extend({ id: z.string() })

    .safeParse(body);



  if (!parsed.success) {

    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  }



  const existing = await prisma.taxDeadline.findUnique({
    where: { id: parsed.data.id },
    include: { client: { select: { name: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const deadline = await prisma.taxDeadline.update({

    where: { id: parsed.data.id },

    data: {

      clientId: parsed.data.clientId,

      taxType: parsed.data.taxType,

      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,

      notes: parsed.data.notes,

      status: parsed.data.status,

    },

  });



  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.TAX_DEADLINES,
    description: `Updated tax deadline "${deadline.taxType}" for ${existing.client.name}`,
    entityId: deadline.id,
    entityLabel: existing.client.name,
    entityPath: activityPaths.taxDeadlines(existing.clientId),
    clientId: existing.clientId,
  });

  scheduleDeadlineSync();
  return NextResponse.json(deadline);
}


