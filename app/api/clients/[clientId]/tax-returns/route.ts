import { ACTIVITY_MODULES, logActivity } from "@/lib/activity-log";
import { activityPaths } from "@/lib/activity-log-routes";
import { auth } from "@/lib/auth";
import { jsonCacheHeaders } from "@/lib/cached-queries";
import { prisma } from "@/lib/prisma";
import { canEditClientData } from "@/lib/permissions";
import { getClientServiceScope } from "@/lib/diza-client-scope";
import {
  newTaxTrackerScopeWhere,
  recordMatchesClientScope,
  taxTrackerCreateData,
  taxTrackerWritableSchema,
} from "@/lib/tax-tracker-records";
import {
  DEFAULT_NEW_TAX_TRACKER_YEAR,
  isNewTaxTrackerYear,
  parseNewTaxTrackerYear,
  taxTrackerYearFromDate,
} from "@/lib/workflow-years";
import { ActivityAction, TaxTrackerKind } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";

type Params = { params: Promise<{ clientId: string }> };

function recordLabel(clientName: string) {
  return clientName || "Tax return";
}

export async function GET(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const year = parseNewTaxTrackerYear(new URL(request.url).searchParams.get("year"));
  if (year === null) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const records = await prisma.taxTrackerRecord.findMany({
    where: newTaxTrackerScopeWhere(scope.clientIds, scope.names, year),
    orderBy: { sortOrder: "asc" },
  });

  return NextResponse.json(records, { headers: jsonCacheHeaders() });
}

export async function POST(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const client = { id: scope.id, name: scope.name };

  const parsed = taxTrackerWritableSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { year: requestedYear, ...fields } = parsed.data;
  if (requestedYear !== undefined && !isNewTaxTrackerYear(requestedYear)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const year =
    taxTrackerYearFromDate(fields.recordDate, "NEW") ??
    requestedYear ??
    DEFAULT_NEW_TAX_TRACKER_YEAR;
  const maxOrder = await prisma.taxTrackerRecord.aggregate({
    where: { year, kind: TaxTrackerKind.NEW },
    _max: { sortOrder: true },
  });

  const record = await prisma.taxTrackerRecord.create({
    data: taxTrackerCreateData(fields, {
      kind: TaxTrackerKind.NEW,
      year,
      sortOrder: (maxOrder._max.sortOrder ?? 0) + 1,
      clientId: client.id,
      clientName: client.name,
    }),
  });

  await logActivity(session.user, {
    action: ActivityAction.CREATE,
    module: ACTIVITY_MODULES.TAX_RETURNS,
    description: `Created tax return record for "${client.name}"`,
    entityId: record.id,
    entityLabel: recordLabel(client.name),
    entityPath: activityPaths.taxReturns(client.id),
    clientId: client.id,
  });

  return NextResponse.json(record, { status: 201 });
}

export async function PATCH(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const client = { id: scope.id, name: scope.name };

  const parsed = taxTrackerWritableSchema.partial().extend({ id: z.string() }).safeParse(
    await request.json(),
  );
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const existing = await prisma.taxTrackerRecord.findUnique({
    where: { id: parsed.data.id },
  });
  if (
    !existing ||
    existing.kind !== TaxTrackerKind.NEW ||
    !recordMatchesClientScope(existing, scope.clientIds, scope.names)
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { id, year: requestedYear, kind: _kind, clientId: _clientId, recordDate, ...fields } =
    parsed.data;
  if (requestedYear !== undefined && !isNewTaxTrackerYear(requestedYear)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }

  const nextYear =
    taxTrackerYearFromDate(recordDate ?? existing.recordDate, "NEW") ??
    requestedYear ??
    existing.year;
  const maxOrder =
    nextYear !== existing.year
      ? await prisma.taxTrackerRecord.aggregate({
          where: { year: nextYear, kind: TaxTrackerKind.NEW },
          _max: { sortOrder: true },
        })
      : null;

  const record = await prisma.taxTrackerRecord.update({
    where: { id },
    data: {
      year: nextYear,
      clientId: client.id,
      clientName: client.name,
      sortOrder:
        maxOrder === null ? undefined : (maxOrder._max.sortOrder ?? 0) + 1,
      ...(fields.efileDateUsama !== undefined ? { efileDateUsama: fields.efileDateUsama } : {}),
      ...(fields.efileStatus !== undefined ? { efileStatus: fields.efileStatus } : {}),
      ...(recordDate !== undefined ? { recordDate } : {}),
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

  await logActivity(session.user, {
    action: ActivityAction.UPDATE,
    module: ACTIVITY_MODULES.TAX_RETURNS,
    description: `Updated tax return record for "${client.name}"`,
    entityId: record.id,
    entityLabel: recordLabel(client.name),
    entityPath: activityPaths.taxReturns(client.id),
    clientId: client.id,
  });

  return NextResponse.json(record);
}

export async function DELETE(request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user || !canEditClientData(session.user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { clientId } = await params;
  const scope = await getClientServiceScope(clientId);
  if (!scope) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const client = { id: scope.id, name: scope.name };

  const { id } = await request.json();
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const existing = await prisma.taxTrackerRecord.findUnique({ where: { id } });
  if (
    !existing ||
    existing.kind !== TaxTrackerKind.NEW ||
    !recordMatchesClientScope(existing, scope.clientIds, scope.names)
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.taxTrackerRecord.delete({ where: { id } });

  await logActivity(session.user, {
    action: ActivityAction.DELETE,
    module: ACTIVITY_MODULES.TAX_RETURNS,
    description: `Deleted tax return record for "${client.name}"`,
    entityId: id,
    entityLabel: recordLabel(client.name),
    entityPath: activityPaths.taxReturns(client.id),
    clientId: client.id,
  });

  return NextResponse.json({ success: true });
}
