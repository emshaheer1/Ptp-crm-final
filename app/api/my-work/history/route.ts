import { Prisma, WorkHistoryActionType } from "@prisma/client";
import { NextResponse } from "next/server";
import { invalidClearPinResponse, readJsonBody } from "@/lib/clear-pin";
import {
  endOfDay,
  requireMyWorkUser,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from "@/lib/my-work-server";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 40;

const ACTION_TYPES = new Set<string>(Object.values(WorkHistoryActionType));

function rangeWhere(range: string | null): Prisma.WorkHistoryEntryWhereInput {
  const now = new Date();
  if (range === "today") {
    return { createdAt: { gte: startOfDay(now), lte: endOfDay(now) } };
  }
  if (range === "yesterday") {
    const day = new Date(now);
    day.setDate(day.getDate() - 1);
    return { createdAt: { gte: startOfDay(day), lte: endOfDay(day) } };
  }
  if (range === "week") {
    return { createdAt: { gte: startOfWeek(now) } };
  }
  if (range === "month") {
    return { createdAt: { gte: startOfMonth(now) } };
  }
  return {};
}

export async function GET(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const range = searchParams.get("range");
  const actionType = searchParams.get("actionType");
  const cursor = searchParams.get("cursor");
  const take = Math.min(Number(searchParams.get("limit") ?? PAGE_SIZE) || PAGE_SIZE, 2000);

  const where: Prisma.WorkHistoryEntryWhereInput = {
    userId: authResult.userId,
    ...rangeWhere(range),
    ...(actionType && ACTION_TYPES.has(actionType)
      ? { actionType: actionType as WorkHistoryActionType }
      : {}),
    ...(search
      ? {
          OR: [
            { actionDescription: { contains: search, mode: "insensitive" } },
            { entityName: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const entries = await prisma.workHistoryEntry.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(cursor
      ? {
          cursor: { id: cursor },
          skip: 1,
        }
      : {}),
    select: {
      id: true,
      actionType: true,
      actionDescription: true,
      entityType: true,
      entityId: true,
      entityName: true,
      entityPath: true,
      metadata: true,
      createdAt: true,
    },
  });

  const hasMore = entries.length > take;
  const page = hasMore ? entries.slice(0, take) : entries;
  const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null;

  return NextResponse.json({
    entries: page,
    nextCursor,
    hasMore,
  });
}

export async function DELETE(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const body = await readJsonBody(request);
  const pinError = invalidClearPinResponse(body.pin);
  if (pinError) return pinError;

  await prisma.workHistoryEntry.deleteMany({
    where: { userId: authResult.userId },
  });

  return NextResponse.json({ success: true });
}
