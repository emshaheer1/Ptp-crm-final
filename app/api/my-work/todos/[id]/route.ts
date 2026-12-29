import { PersonalTodoPriority, PersonalTodoStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { logWorkHistory } from "@/lib/work-history";
import { parseOptionalDate, requireMyWorkUser } from "@/lib/my-work-server";
import { prisma } from "@/lib/prisma";
import { WorkHistoryActionType } from "@prisma/client";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")).or(z.null()),
  priority: z.nativeEnum(PersonalTodoPriority).optional(),
  status: z.nativeEnum(PersonalTodoStatus).optional(),
});

export async function PATCH(request: Request, { params }: Params) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const { id } = await params;
  const existing = await prisma.personalTodo.findFirst({
    where: { id, userId: authResult.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid to-do" },
      { status: 400 },
    );
  }

  const nextStatus = parsed.data.status ?? existing.status;
  const completedAt =
    nextStatus === PersonalTodoStatus.COMPLETED
      ? existing.completedAt ?? new Date()
      : null;

  const todo = await prisma.personalTodo.update({
    where: { id },
    data: {
      title: parsed.data.title,
      description:
        parsed.data.description === undefined
          ? undefined
          : parsed.data.description || null,
      dueDate:
        parsed.data.dueDate === undefined
          ? undefined
          : parseOptionalDate(parsed.data.dueDate),
      priority: parsed.data.priority,
      status: parsed.data.status,
      completedAt,
    },
  });

  if (
    parsed.data.status === PersonalTodoStatus.COMPLETED &&
    existing.status !== PersonalTodoStatus.COMPLETED
  ) {
    await logWorkHistory(
      { id: authResult.userId, username: authResult.session.user.username },
      {
        actionType: WorkHistoryActionType.OTHER,
        actionDescription: "Completed to-do",
        entityType: "personal-todo",
        entityId: todo.id,
        entityName: todo.title,
        entityPath: "/my-work/to-do",
      },
    );
  }

  return NextResponse.json(todo);
}

export async function DELETE(_request: Request, { params }: Params) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const { id } = await params;
  const deleted = await prisma.personalTodo.deleteMany({
    where: { id, userId: authResult.userId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
