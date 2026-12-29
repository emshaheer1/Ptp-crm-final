import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { canAccessBusinessEssentialsPage } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import {
  STATE_BUSINESS_REGISTRATION_EMPTY_FORM,
  type StateBusinessRegistrationRecord,
} from "@/lib/state-business-registration";
import { ActivityAction } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

const recordSchema = z.object({
  state: z.string().trim().min(1, "State is required").max(8),
  agencyDepartment: z.string().optional(),
  formLink: z.string().optional(),
  formPurpose: z.string().optional(),
  descriptionWhenUsed: z.string().optional(),
  filingMethod: z.string().optional(),
  filingFee: z.string().optional(),
  mailingAddress: z.string().optional(),
  processingTime: z.string().optional(),
  requiredDocuments: z.string().optional(),
  notes: z.string().optional(),
});

function newRecordId() {
  return `sbr_${crypto.randomUUID().replace(/-/g, "")}`;
}

function clean(value: string | undefined) {
  return value?.trim() ?? "";
}

function recordLabel(record: Pick<StateBusinessRegistrationRecord, "state" | "formPurpose">) {
  return record.formPurpose
    ? `${record.state} ${record.formPurpose}`
    : `${record.state} registration`;
}

async function listRecords() {
  return prisma.$queryRaw<StateBusinessRegistrationRecord[]>`
    SELECT
      id,
      "sortOrder",
      state,
      "agencyDepartment",
      "formLink",
      "formPurpose",
      "descriptionWhenUsed",
      "filingMethod",
      "filingFee",
      "mailingAddress",
      "processingTime",
      "requiredDocuments",
      notes
    FROM "StateBusinessRegistration"
    ORDER BY "sortOrder" ASC, state ASC
  `;
}

async function findRecord(id: string) {
  const rows = await prisma.$queryRaw<StateBusinessRegistrationRecord[]>`
    SELECT
      id,
      "sortOrder",
      state,
      "agencyDepartment",
      "formLink",
      "formPurpose",
      "descriptionWhenUsed",
      "filingMethod",
      "filingFee",
      "mailingAddress",
      "processingTime",
      "requiredDocuments",
      notes
    FROM "StateBusinessRegistration"
    WHERE id = ${id}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

async function nextSortOrder() {
  const rows = await prisma.$queryRaw<Array<{ max: number | null }>>`
    SELECT MAX("sortOrder") AS max FROM "StateBusinessRegistration"
  `;
  return (rows[0]?.max ?? 0) + 1;
}

export async function GET() {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/state-business-registration",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json(await listRecords());
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/state-business-registration",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = recordSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
      { status: 400 },
    );
  }

  const id = newRecordId();
  const sortOrder = await nextSortOrder();
  const now = new Date();
  const fields = {
    ...STATE_BUSINESS_REGISTRATION_EMPTY_FORM,
    state: parsed.data.state.toUpperCase(),
    agencyDepartment: clean(parsed.data.agencyDepartment),
    formLink: clean(parsed.data.formLink),
    formPurpose: clean(parsed.data.formPurpose),
    descriptionWhenUsed: clean(parsed.data.descriptionWhenUsed),
    filingMethod: clean(parsed.data.filingMethod),
    filingFee: clean(parsed.data.filingFee),
    mailingAddress: clean(parsed.data.mailingAddress),
    processingTime: clean(parsed.data.processingTime),
    requiredDocuments: clean(parsed.data.requiredDocuments),
    notes: clean(parsed.data.notes),
  };

  await prisma.$executeRaw`
    INSERT INTO "StateBusinessRegistration" (
      id, "sortOrder", state, "agencyDepartment", "formLink", "formPurpose",
      "descriptionWhenUsed", "filingMethod", "filingFee", "mailingAddress",
      "processingTime", "requiredDocuments", notes, "createdAt", "updatedAt"
    )
    VALUES (
      ${id}, ${sortOrder}, ${fields.state}, ${fields.agencyDepartment}, ${fields.formLink},
      ${fields.formPurpose}, ${fields.descriptionWhenUsed}, ${fields.filingMethod},
      ${fields.filingFee}, ${fields.mailingAddress}, ${fields.processingTime},
      ${fields.requiredDocuments}, ${fields.notes}, ${now}, ${now}
    )
  `;

  const record = (await findRecord(id))!;
  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.STATE_BUSINESS_REGISTRATION,
    description: `Created state business registration for "${recordLabel(record)}"`,
    entityId: record.id,
    entityLabel: recordLabel(record),
    entityPath: activityPaths.stateBusinessRegistration(),
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/state-business-registration",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = recordSchema.partial().extend({ id: z.string() }).safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
      { status: 400 },
    );
  }

  const existing = await findRecord(parsed.data.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, ...raw } = parsed.data;
  const next = {
    state: raw.state !== undefined ? raw.state.trim().toUpperCase() : existing.state,
    agencyDepartment:
      raw.agencyDepartment !== undefined ? clean(raw.agencyDepartment) : existing.agencyDepartment,
    formLink: raw.formLink !== undefined ? clean(raw.formLink) : existing.formLink,
    formPurpose: raw.formPurpose !== undefined ? clean(raw.formPurpose) : existing.formPurpose,
    descriptionWhenUsed:
      raw.descriptionWhenUsed !== undefined
        ? clean(raw.descriptionWhenUsed)
        : existing.descriptionWhenUsed,
    filingMethod: raw.filingMethod !== undefined ? clean(raw.filingMethod) : existing.filingMethod,
    filingFee: raw.filingFee !== undefined ? clean(raw.filingFee) : existing.filingFee,
    mailingAddress:
      raw.mailingAddress !== undefined ? clean(raw.mailingAddress) : existing.mailingAddress,
    processingTime:
      raw.processingTime !== undefined ? clean(raw.processingTime) : existing.processingTime,
    requiredDocuments:
      raw.requiredDocuments !== undefined
        ? clean(raw.requiredDocuments)
        : existing.requiredDocuments,
    notes: raw.notes !== undefined ? clean(raw.notes) : existing.notes,
  };
  const now = new Date();

  await prisma.$executeRaw`
    UPDATE "StateBusinessRegistration"
    SET
      state = ${next.state},
      "agencyDepartment" = ${next.agencyDepartment},
      "formLink" = ${next.formLink},
      "formPurpose" = ${next.formPurpose},
      "descriptionWhenUsed" = ${next.descriptionWhenUsed},
      "filingMethod" = ${next.filingMethod},
      "filingFee" = ${next.filingFee},
      "mailingAddress" = ${next.mailingAddress},
      "processingTime" = ${next.processingTime},
      "requiredDocuments" = ${next.requiredDocuments},
      notes = ${next.notes},
      "updatedAt" = ${now}
    WHERE id = ${id}
  `;

  const record = (await findRecord(id))!;
  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.STATE_BUSINESS_REGISTRATION,
    description: `Updated state business registration for "${recordLabel(record)}"`,
    entityId: record.id,
    entityLabel: recordLabel(record),
    entityPath: activityPaths.stateBusinessRegistration(),
  });

  return NextResponse.json(record);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canAccessBusinessEssentialsPage(
    session.user,
    "/business-essentials/state-business-registration",
  )) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const id = typeof body.id === "string" ? body.id : null;
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await findRecord(id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.$executeRaw`
    DELETE FROM "StateBusinessRegistration" WHERE id = ${id}
  `;

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.STATE_BUSINESS_REGISTRATION,
    description: `Deleted state business registration for "${recordLabel(existing)}"`,
    entityId: id,
    entityLabel: recordLabel(existing),
    entityPath: activityPaths.stateBusinessRegistration(),
  });

  return NextResponse.json({ success: true });
}
