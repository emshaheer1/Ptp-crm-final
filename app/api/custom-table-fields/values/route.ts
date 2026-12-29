import { auth } from "@/lib/auth";
import { canEditClientData } from "@/lib/permissions";
import {
  deleteCustomTableFieldValue,
  findCustomTableField,
  upsertCustomTableFieldValue,
} from "@/lib/custom-table-fields-db";
import { NextResponse } from "next/server";
import { z } from "zod";

const DATE_VALUE = /^\d{4}-\d{2}-\d{2}$/;

const valueSchema = z.object({
  fieldId: z.string().min(1),
  recordId: z.string().min(1),
  value: z.string().max(500),
});

export async function PUT(request: Request) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = valueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid custom field value." }, { status: 400 });
  }

  const field = await findCustomTableField(parsed.data.fieldId);
  if (!field) {
    return NextResponse.json({ error: "Custom field not found." }, { status: 404 });
  }

  const value = parsed.data.value.trim();
  if (field.type === "DATE" && value && !DATE_VALUE.test(value)) {
    return NextResponse.json({ error: "Enter a valid date." }, { status: 400 });
  }
  if (
    field.type === "DROPDOWN" &&
    value &&
    !field.options.includes(value)
  ) {
    return NextResponse.json({ error: "Select a dropdown option." }, { status: 400 });
  }

  if (!value) {
    await deleteCustomTableFieldValue(parsed.data.fieldId, parsed.data.recordId);
    return NextResponse.json({
      fieldId: parsed.data.fieldId,
      recordId: parsed.data.recordId,
      value: "",
    });
  }

  const saved = await upsertCustomTableFieldValue({
    fieldId: parsed.data.fieldId,
    recordId: parsed.data.recordId,
    value,
  });
  return NextResponse.json(saved);
}
