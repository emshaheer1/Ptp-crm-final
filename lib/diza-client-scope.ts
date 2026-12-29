import { ClientCategory } from "@prisma/client";
import { dizaBrandFromCompany } from "@/lib/diza-brand";
import { prisma } from "@/lib/prisma";

export type ClientServiceScope = {
  id: string;
  name: string;
  category: ClientCategory;
  clientIds: string[];
  names: string[];
  shared: boolean;
};

export async function getClientServiceScope(
  clientId: string,
): Promise<ClientServiceScope | null> {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, name: true, category: true, companyName: true },
  });
  if (!client) return null;

  if (client.category !== ClientCategory.DIZA) {
    return {
      id: client.id,
      name: client.name,
      category: client.category,
      clientIds: [client.id],
      names: [client.name],
      shared: false,
    };
  }

  const brand = dizaBrandFromCompany(client.companyName);
  const siblings = await prisma.client.findMany({
    where: { category: ClientCategory.DIZA },
    select: { id: true, companyName: true },
  });
  const sameBrand = siblings.filter(
    (item) => dizaBrandFromCompany(item.companyName) === brand,
  );
  const companyNames = [
    ...new Set(sameBrand.map((item) => item.companyName.trim()).filter(Boolean)),
  ];

  return {
    id: client.id,
    name: client.name,
    category: client.category,
    clientIds: sameBrand.map((item) => item.id),
    names: companyNames,
    shared: true,
  };
}

export function belongsToClientScope(
  recordClientId: string | null | undefined,
  scope: Pick<ClientServiceScope, "clientIds">,
) {
  return Boolean(recordClientId && scope.clientIds.includes(recordClientId));
}

export function namedOrOwnedWhere(scope: ClientServiceScope) {
  return {
    OR: [
      { clientId: { in: scope.clientIds } },
      ...(scope.names.length > 0
        ? [
            {
              AND: [
                { clientId: null },
                { clientName: { in: scope.names } },
              ],
            },
          ]
        : []),
    ],
  };
}

/** Keep shared Diza service rows when one of the businesses is deleted. */
export async function reassignDizaServiceRecords(fromClientId: string) {
  const source = await prisma.client.findUnique({
    where: { id: fromClientId },
    select: { companyName: true },
  });
  const brand = dizaBrandFromCompany(source?.companyName);
  const candidates = await prisma.client.findMany({
    where: {
      category: ClientCategory.DIZA,
      id: { not: fromClientId },
    },
    select: { id: true, companyName: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  const sibling = candidates.find(
    (item) => dizaBrandFromCompany(item.companyName) === brand,
  );
  if (!sibling) return false;

  await prisma.$transaction([
    prisma.payrollRecord.updateMany({
      where: { clientId: fromClientId },
      data: { clientId: sibling.id },
    }),
    prisma.payrollTaxRecord.updateMany({
      where: { clientId: fromClientId },
      data: { clientId: sibling.id },
    }),
    prisma.salesTaxRecord.updateMany({
      where: { clientId: fromClientId },
      data: { clientId: sibling.id },
    }),
    prisma.bookkeepingRecord.updateMany({
      where: { clientId: fromClientId },
      data: { clientId: sibling.id },
    }),
    prisma.bookkeepingEntry.updateMany({
      where: { clientId: fromClientId },
      data: { clientId: sibling.id },
    }),
    prisma.taxTrackerRecord.updateMany({
      where: { clientId: fromClientId },
      data: { clientId: sibling.id },
    }),
  ]);

  return true;
}
