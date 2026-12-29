import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMyWorkUser } from "@/lib/my-work-server";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().trim().min(1).max(20000).optional(),
  isPinned: z.boolean().optional(),
  clientId: z.string().min(1).optional().or(z.literal("")).or(z.null()),
});

export async function PATCH(request: Request, { params }: Params) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const { id } = await params;
  const existing = await prisma.personalNote.findFirst({
    where: { id, userId: authResult.userId },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const parsed = patchSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid note" },
      { status: 400 },
    );
  }

  let clientId: string | null | undefined;
  if (parsed.data.clientId !== undefined) {
    clientId = parsed.data.clientId || null;
    if (clientId) {
      const client = await prisma.client.findUnique({
        where: { id: clientId },
        select: { id: true },
      });
      if (!client) {
        return NextResponse.json({ error: "Client not found" }, { status: 404 });
      }
    }
  }

  const note = await prisma.personalNote.update({
    where: { id },
    data: {
      title: parsed.data.title,
      content: parsed.data.content,
      isPinned: parsed.data.isPinned,
      clientId,
    },
    include: { client: { select: { id: true, name: true } } },
  });

  return NextResponse.json(note);
}

export async function DELETE(_request: Request, { params }: Params) {
  const authResult = await requireMyWorkUser();
  if (authResult.error) return authResult.error;

  const { id } = await params;
  const deleted = await prisma.personalNote.deleteMany({
    where: { id, userId: authResult.userId },
  });
  if (deleted.count === 0) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
