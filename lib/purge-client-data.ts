import { prisma } from "@/lib/prisma";

function ownedOrOrphanName(
  clientId: string,
  clientName: string,
  nameField: "clientName" | "companyName" = "clientName",
) {
  const name = clientName.trim();
  return {
    OR: [
      { clientId },
      ...(name
        ? [
            {
              AND: [
                { clientId: null },
                {
                  [nameField]: {
                    equals: name,
                    mode: "insensitive" as const,
                  },
                },
              ],
            },
          ]
        : []),
    ],
  };
}

/**
 * Hard-delete every CRM row owned by a client (and name-matched orphans
 * left behind by older SetNull deletes) before the Client row itself is removed.
 */
export async function purgeClientOwnedData(clientId: string, clientName: string) {
  const [bookkeepingRecords, salesTaxRecords, bookkeepingEntries, payrollRecords, payrollTaxRecords, taxDeadlines, tasks, annualReports] =
    await Promise.all([
      prisma.bookkeepingRecord.findMany({
        where: ownedOrOrphanName(clientId, clientName),
        select: { id: true },
      }),
      prisma.salesTaxRecord.findMany({
        where: ownedOrOrphanName(clientId, clientName),
        select: { id: true },
      }),
      prisma.bookkeepingEntry.findMany({
        where: { clientId },
        select: { id: true },
      }),
      prisma.payrollRecord.findMany({
        where: { clientId },
        select: { id: true },
      }),
      prisma.payrollTaxRecord.findMany({
        where: { clientId },
        select: { id: true },
      }),
      prisma.taxDeadline.findMany({
        where: { clientId },
        select: { id: true },
      }),
      prisma.task.findMany({
        where: { clientId },
        select: { id: true },
      }),
      prisma.annualReportTrackerRecord.findMany({
        where: ownedOrOrphanName(clientId, clientName, "companyName"),
        select: { id: true },
      }),
    ]);

  const sourceKeys = [
    ...bookkeepingRecords.map((row) => `bookkeeping-record:${row.id}`),
    ...salesTaxRecords.map((row) => `sales-tax:${row.id}`),
    ...bookkeepingEntries.map((row) => `bookkeeping-entry:${row.id}`),
    ...payrollRecords.map((row) => `payroll:${row.id}`),
    ...payrollTaxRecords.flatMap((row) => [
      `payroll-tax:${row.id}`,
      `payroll-tax-withdrawal:${row.id}`,
    ]),
    ...taxDeadlines.map((row) => `tax-deadline:${row.id}`),
    ...tasks.map((row) => `task:${row.id}`),
    ...annualReports.map((row) => `annual-report:${row.id}`),
  ];

  await prisma.$transaction([
    ...(sourceKeys.length > 0
      ? [
          prisma.deadlineWorkItem.deleteMany({
            where: { sourceKey: { in: sourceKeys } },
          }),
        ]
      : []),
    prisma.bookkeepingRecord.deleteMany({
      where: ownedOrOrphanName(clientId, clientName),
    }),
    prisma.salesTaxRecord.deleteMany({
      where: ownedOrOrphanName(clientId, clientName),
    }),
    prisma.task.deleteMany({ where: { clientId } }),
    prisma.additionalWorkLog.deleteMany({
      where: ownedOrOrphanName(clientId, clientName),
    }),
    prisma.taxTrackerRecord.deleteMany({
      where: ownedOrOrphanName(clientId, clientName),
    }),
    prisma.franchiseTaxTrackerRecord.deleteMany({
      where: ownedOrOrphanName(clientId, clientName, "companyName"),
    }),
    prisma.annualReportTrackerRecord.deleteMany({
      where: ownedOrOrphanName(clientId, clientName, "companyName"),
    }),
    prisma.mailTrackingRecord.deleteMany({
      where: ownedOrOrphanName(clientId, clientName),
    }),
    prisma.customTableField.deleteMany({ where: { clientId } }),
    prisma.notification.deleteMany({
      where: {
        OR: [
          { notifyClientId: clientId },
          ...(clientName.trim()
            ? [
                {
                  clientName: {
                    equals: clientName.trim(),
                    mode: "insensitive" as const,
                  },
                },
              ]
            : []),
        ],
      },
    }),
  ]);
}

/** One-shot cleanup for orphans left by older SetNull client deletes. */
export async function purgeOrphanedNamedClientRecords(clientName: string) {
  const name = clientName.trim();
  if (!name) return;

  await purgeClientOwnedData("__missing-client__", name);
}
