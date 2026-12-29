import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canManageWorkflow } from "@/lib/permissions";
import {
  resolveClientForTaxTracker,
  taxTrackerCreateData,
  taxTrackerWritableSchema,
} from "@/lib/tax-tracker-records";
import {
  DEFAULT_NEW_TAX_TRACKER_YEAR,
  DEFAULT_TAX_TRACKER_YEAR,
  isAllowedTaxTrackerYear,
  parseTaxTrackerYearForKind,
  taxTrackerYearFromDate,
} from "@/lib/workflow-years";
import { ActivityAction, TaxTrackerKind } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

function recordLabel(clientName: string) {
  return clientName || "Tax tracker record";
}

function parseKind(value: string | null | undefined): TaxTrackerKind {
  return value === TaxTrackerKind.NEW ? TaxTrackerKind.NEW : TaxTrackerKind.OLD;
}

function activityForKind(kind: TaxTrackerKind) {
  return kind === TaxTrackerKind.NEW
    ? {
        module: ACTIVITY_MODULES.NEW_TAX_TRACKER,
        entityPath: activityPaths.newTaxTracker(),
        label: "new tax tracker",
      }
    : {
        module: ACTIVITY_MODULES.TAX_TRACKER,
        entityPath: activityPaths.taxTracker(),
        label: "old tax tracker",
      };
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const kind = parseKind(url.searchParams.get("kind"));
  const year = parseTaxTrackerYearForKind(url.searchParams.get("year"), kind);
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const records = await prisma.taxTrackerRecord.findMany({
    where: { year, kind },
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json(records, { headers: jsonCacheHeaders() });
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = taxTrackerWritableSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { clientId, year: requestedYear, kind: requestedKind, ...fields } = parsed.data;
  const kind = requestedKind ?? TaxTrackerKind.OLD;
  if (requestedYear !== undefined && !isAllowedTaxTrackerYear(requestedYear, kind)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }
  const year =
    taxTrackerYearFromDate(fields.recordDate, kind) ??
    requestedYear ??
    (kind === TaxTrackerKind.NEW
      ? DEFAULT_NEW_TAX_TRACKER_YEAR
      : DEFAULT_TAX_TRACKER_YEAR);
  const resolved = await resolveClientForTaxTracker(clientId, fields.clientName);
  const linkedClientId =
    kind === TaxTrackerKind.NEW ? resolved?.id ?? null : clientId || null;
  const linkedClientName =
    (fields.clientName ?? "").trim() || resolved?.name || "";
  const maxOrder = await prisma.taxTrackerRecord.aggregate({
    where: { year, kind },
    _max: { sortOrder: true },
  });

  const record = await prisma.taxTrackerRecord.create({
    data: taxTrackerCreateData(parsed.data, {
      kind,
      year,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      clientId: linkedClientId,
      clientName: linkedClientName,
    }),
  });

  const meta = activityForKind(record.kind);
  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: meta.module,
    description: `Created ${meta.label} record for "${record.clientName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.clientName),
    entityPath: meta.entityPath,
    clientId: record.clientId,
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  const parsed = taxTrackerWritableSchema.partial().extend({ id: z.string() }).safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.taxTrackerRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const {
    id,
    clientId,
    year: requestedYear,
    kind: _kind,
    recordDate,
    ...fields
  } = parsed.data;
  if (requestedYear !== undefined && !isAllowedTaxTrackerYear(requestedYear, existing.kind)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }
  const nextYear =
    taxTrackerYearFromDate(recordDate ?? existing.recordDate, existing.kind) ??
    requestedYear ??
    existing.year;
  const nextClientName =
    fields.clientName !== undefined ? fields.clientName : existing.clientName;
  const resolved = await resolveClientForTaxTracker(
    clientId !== undefined ? clientId : existing.clientId,
    nextClientName,
  );
  const linkedClientId =
    existing.kind === TaxTrackerKind.NEW
      ? resolved?.id ?? null
      : clientId !== undefined
        ? clientId || null
        : existing.clientId;
  const maxOrder =
    nextYear !== existing.year
      ? await prisma.taxTrackerRecord.aggregate({
          where: { year: nextYear, kind: existing.kind },
          _max: { sortOrder: true },
        })
      : null;
  const record = await prisma.taxTrackerRecord.update({
    where: { id },
    data: {
      year: nextYear,
      clientId: linkedClientId,
      sortOrder:
        maxOrder === null
          ? undefined
          : (maxOrder._max.sortOrder ?? 0) + 1,
      ...(fields.efileDateUsama !== undefined ? { efileDateUsama: fields.efileDateUsama } : {}),
      ...(fields.efileStatus !== undefined ? { efileStatus: fields.efileStatus } : {}),
      ...(recordDate !== undefined ? { recordDate } : {}),
      ...(fields.clientName !== undefined ? { clientName: fields.clientName } : {}),
      ...(fields.taxForm !== undefined ? { taxForm: fields.taxForm } : {}),
      ...(fields.extension !== undefined ? { extension: fields.extension } : {}),
      ...(fields.locationLink !== undefined ? { locationLink: fields.locationLink } : {}),
      ...(fields.dataEnteredInSoftware !== undefined
        ? { dataEnteredInSoftware: fields.dataEnteredInSoftware }
        : {}),
      ...(fields.enteredBy !== undefined ? { enteredBy: fields.enteredBy } : {}),
      ...(fields.tr2025Status !== undefined ? { tr2025Status: fields.tr2025Status } : {}),
      ...(fields.notesByPreparer !== undefined ? { notesByPreparer: fields.notesByPreparer } : {}),
      ...(fields.invoiceAmount !== undefined ? { invoiceAmount: fields.invoiceAmount } : {}),
      ...(fields.readyForReview !== undefined ? { readyForReview: fields.readyForReview } : {}),
      ...(fields.notesByReviewer !== undefined ? { notesByReviewer: fields.notesByReviewer } : {}),
      ...(fields.dateOfReview !== undefined ? { dateOfReview: fields.dateOfReview } : {}),
      ...(fields.paymentReceived !== undefined ? { paymentReceived: fields.paymentReceived } : {}),
      ...(fields.returnCompleted !== undefined ? { returnCompleted: fields.returnCompleted } : {}),
      ...(fields.form8879Signed !== undefined ? { form8879Signed: fields.form8879Signed } : {}),
      ...(fields.efilled !== undefined ? { efilled: fields.efilled } : {}),
    },
  });

  const meta = activityForKind(record.kind);
  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: meta.module,
    description: `Updated ${meta.label} record for "${record.clientName}"`,
    entityId: record.id,
    entityLabel: recordLabel(record.clientName),
    entityPath: meta.entityPath,
    clientId: record.clientId,
  });

  return NextResponse.json(record);
}

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user || !canManageWorkflow(session.user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await request.json();
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = await prisma.taxTrackerRecord.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.taxTrackerRecord.delete({ where: { id } });

  const meta = activityForKind(existing.kind);
  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: meta.module,
    description: `Deleted ${meta.label} record for "${existing.clientName}"`,
    entityId: id,
    entityLabel: recordLabel(existing.clientName),
    entityPath: meta.entityPath,
    clientId: existing.clientId,
  });

  return NextResponse.json({ success: true });
}
