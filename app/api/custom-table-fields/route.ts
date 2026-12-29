import { auth } from "@/lib/auth";
import { canEditClientData } from "@/lib/permissions";
import {
  createCustomTableField,
  deleteCustomTableField,
  listCustomTableFields,
  listCustomTableFieldValuesForModule,
} from "@/lib/custom-table-fields-db";
import { NextResponse } from "next/server";
import { z } from "zod";

const createSchema = z
  .object({
    module: z.string().min(1).max(80),
    clientId: z.string().min(1).optional().nullable(),
    name: z.string().trim().min(1).max(80),
    type: z.enum(["TEXT", "DATE", "DROPDOWN"]),
    options: z.array(z.string().trim().max(80)).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== "DROPDOWN") return;
    const options = [
      ...new Set((data.options ?? []).map((option) => option.trim()).filter(Boolean)),
    ];
    if (options.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Add at least two dropdown options.",
        path: ["options"],
      });
    }
  });

const deleteSchema = z.object({
  id: z.string().min(1),
});

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const moduleName = searchParams.get("module")?.trim();
  if (!moduleName) {
    return NextResponse.json({ error: "Module is required." }, { status: 400 });
  }

  const clientId = searchParams.get("clientId")?.trim() || null;
  const [fields, valueRows] = await Promise.all([
    listCustomTableFields(moduleName, clientId),
    listCustomTableFieldValuesForModule(moduleName, clientId),
  ]);

  const values: Record<string, Record<string, string>> = {};
  for (const row of valueRows) {
    if (!values[row.recordId]) values[row.recordId] = {};
    values[row.recordId][row.fieldId] = row.value;
  }

  return NextResponse.json({ fields, values });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message ?? "Please complete the custom field details.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const field = await createCustomTableField({
    ...parsed.data,
    options:
      parsed.data.type === "DROPDOWN"
        ? parsed.data.options?.map((option) => option.trim()).filter(Boolean)
        : undefined,
  });
  return NextResponse.json(field, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Field id is required." }, { status: 400 });
  }

  await deleteCustomTableField(parsed.data.id);
  return NextResponse.json({ success: true });
}
