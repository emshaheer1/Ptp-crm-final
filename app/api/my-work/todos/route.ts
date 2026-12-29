import { PersonalTodoPriority, PersonalTodoStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { invalidClearPinResponse, readJsonBody } from "@/lib/clear-pin";
import { parseOptionalDate, requireMyWorkUser } from "@/lib/my-work-server";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  dueDate: z.string().optional().or(z.literal("")).or(z.null()),
  priority: z.nativeEnum(PersonalTodoPriority).optional(),
});

export async function GET() {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const todos = await prisma.personalTodo.findMany({
    where: { userId: authResult.userId },
    orderBy: [{ status: "desc" }, { dueDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(todos);
}

export async function POST(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const parsed = createSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid to-do" },
      { status: 400 },
    );
  }

  const todo = await prisma.personalTodo.create({
    data: {
      userId: authResult.userId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      dueDate: parseOptionalDate(parsed.data.dueDate),
      priority: parsed.data.priority ?? PersonalTodoPriority.MEDIUM,
      status: PersonalTodoStatus.PENDING,
    },
  });

  return NextResponse.json(todo, { status: 201 });
}

export async function DELETE(request: Request) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const body = await readJsonBody(request);
  const pinError = invalidClearPinResponse(body.pin);
  if (pinError) return pinError;

  await prisma.personalTodo.deleteMany({
    where: { userId: authResult.userId },
  });

  return NextResponse.json({ success: true });
}
