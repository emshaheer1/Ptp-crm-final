import { PersonalTodoStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { endOfDay, requireMyWorkUser, startOfDay } from "@/lib/my-work-server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const todayStart = startOfDay();
  const todayEnd = endOfDay();
  const userId = authResult.userId;

  const [remaining, completedToday, activitiesToday] = await Promise.all([
    prisma.personalTodo.count({
      where: {
        userId,
        status: PersonalTodoStatus.PENDING,
        OR: [{ dueDate: null }, { dueDate: { lte: todayEnd } }],
      },
    }),
    prisma.personalTodo.count({
      where: {
        userId,
        status: PersonalTodoStatus.COMPLETED,
        completedAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    prisma.workHistoryEntry.count({
      where: {
        userId,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
    }),
  ]);

  return NextResponse.json({
    todayTodos: remaining + completedToday,
    completed: completedToday,
    remaining,
    activitiesToday,
  });
}
