import { prisma } from "@/lib/prisma";
import {
  TAX_TRACKER_EFILE_STATUSES,
  TAX_TRACKER_YES_NO,
} from "@/lib/tax-tracker";
import { Prisma, TaxTrackerKind } from "@prisma/client";
import { z } from "zod";

export const taxTrackerWritableSchema = z.object({
  year: z.number().int().optional(),
  kind: z.nativeEnum(TaxTrackerKind).optional(),
  clientId: z.string().optional(),
  efileDateUsama: z.string().optional(),
  efileStatus: z.enum(TAX_TRACKER_EFILE_STATUSES).optional(),
  recordDate: z.string().optional(),
  clientName: z.string().optional(),
  taxForm: z.string().optional(),
  extension: z.string().optional(),
  locationLink: z.string().optional(),
  dataEnteredInSoftware: z.enum(TAX_TRACKER_YES_NO).optional(),
  enteredBy: z.string().optional(),
  tr2025Status: z.string().optional(),
  notesByPreparer: z.string().optional(),
  invoiceAmount: z.string().optional(),
  readyForReview: z.enum(TAX_TRACKER_YES_NO).optional(),
  notesByReviewer: z.string().optional(),
  dateOfReview: z.string().optional(),
  paymentReceived: z.enum(TAX_TRACKER_YES_NO).optional(),
  returnCompleted: z.enum(TAX_TRACKER_YES_NO).optional(),
  form8879Signed: z.string().optional(),
  efilled: z.string().optional(),
});

export type TaxTrackerWritableFields = z.infer<typeof taxTrackerWritableSchema>;

export async function resolveClientForTaxTracker(
  clientId?: string | null,
  clientName?: string | null,
) {
  const id = clientId?.trim();
  if (id) {
    const byId = await prisma.client.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (byId) return byId;
  }

  const name = clientName?.trim();
  if (!name) return null;

  return prisma.client.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true, name: true },
    orderBy: { updatedAt: "desc" },
  });
}

export function newTaxTrackerClientWhere(
  clientId: string,
  clientName: string,
  year?: number,
): Prisma.TaxTrackerRecordWhereInput {
  return newTaxTrackerScopeWhere([clientId], [clientName], year);
}

export function newTaxTrackerScopeWhere(
  clientIds: string[],
  names: string[],
  year?: number,
): Prisma.TaxTrackerRecordWhereInput {
  return {
    kind: TaxTrackerKind.NEW,
    ...(year !== undefined ? { year } : {}),
    OR: [
      { clientId: { in: clientIds } },
      ...(names.length > 0
        ? [
            {
              AND: [
                { clientId: null },
                { clientName: { in: names } },
              ],
            },
          ]
        : []),
    ],
  };
}

export function recordMatchesClient(
  record: { clientId: string | null; clientName: string },
  clientId: string,
  clientName: string,
) {
  return recordMatchesClientScope(record, [clientId], [clientName]);
}

export function recordMatchesClientScope(
  record: { clientId: string | null; clientName: string },
  clientIds: string[],
  names: string[],
) {
  if (record.clientId) return clientIds.includes(record.clientId);
  const name = record.clientName.trim().toLowerCase();
  return names.some((item) => item.trim().toLowerCase() === name);
}

export function taxTrackerCreateData(
  fields: TaxTrackerWritableFields,
  extras: {
    kind: TaxTrackerKind;
    year: number;
    sortOrder: number;
    clientId: string | null;
    clientName: string;
  },
) {
  return {
    kind: extras.kind,
    year: extras.year,
    sortOrder: extras.sortOrder,
    clientId: extras.clientId,
    clientName: extras.clientName,
    efileDateUsama: fields.efileDateUsama ?? "",
    efileStatus: fields.efileStatus ?? "",
    recordDate: fields.recordDate ?? "",
    taxForm: fields.taxForm ?? "",
    extension: fields.extension ?? "",
    locationLink: fields.locationLink ?? "",
    dataEnteredInSoftware: fields.dataEnteredInSoftware ?? "",
    enteredBy: fields.enteredBy ?? "",
    tr2025Status: fields.tr2025Status ?? "",
    notesByPreparer: fields.notesByPreparer ?? "",
    invoiceAmount: fields.invoiceAmount ?? "",
    readyForReview: fields.readyForReview ?? "",
    notesByReviewer: fields.notesByReviewer ?? "",
    dateOfReview: fields.dateOfReview ?? "",
    paymentReceived: fields.paymentReceived ?? "",
    returnCompleted: fields.returnCompleted ?? "",
    form8879Signed: fields.form8879Signed ?? "",
    efilled: fields.efilled ?? "",
  };
}
