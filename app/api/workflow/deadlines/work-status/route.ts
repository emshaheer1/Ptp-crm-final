import { DeadlineWorkStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { clearNotificationsForSourceKey } from "@/lib/deadline-work";
import { isValidDeadlineSourceKey } from "@/lib/deadline-work-shared";
import { notifyNotificationsUpdated } from "@/lib/notification-events";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { resolveSessionUserId } from "@/lib/session-user";

const schema = z.object({
  sourceKey: z.string().min(1),
  status: z.enum(["PENDING", "COMPLETED"]),
});

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const userId = await resolveSessionUserId(session.user);
  if (!userId) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const parsed = schema.safeParse(await request.json());
  if (!parsed.success || !isValidDeadlineSourceKey(parsed.data.sourceKey)) {
    return NextResponse.json({ error: "Invalid work status" }, { status: 400 });
  }

  const completed = parsed.data.status === "COMPLETED";
  const item = await prisma.deadlineWorkItem.upsert({
    where: { sourceKey: parsed.data.sourceKey },
    create: {
      sourceKey: parsed.data.sourceKey,
      status: completed ? DeadlineWorkStatus.COMPLETED : DeadlineWorkStatus.PENDING,
      completedById: completed ? userId : null,
      completedAt: completed ? new Date() : null,
    },
    update: {
      status: completed ? DeadlineWorkStatus.COMPLETED : DeadlineWorkStatus.PENDING,
      completedById: completed ? userId : null,
      completedAt: completed ? new Date() : null,
    },
  });

  if (completed) {
    await clearNotificationsForSourceKey(parsed.data.sourceKey);
    notifyNotificationsUpdated();
  }

  return NextResponse.json({
    sourceKey: item.sourceKey,
    status: item.status === DeadlineWorkStatus.COMPLETED ? "Completed" : "Pending",
  });
}
