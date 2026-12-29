import { prisma } from "@/lib/prisma";
import { ClientCategory } from "@prisma/client";

export const clientListSelect = {
  id: true,
  name: true,
  companyName: true,
  email: true,
  phone: true,
  status: true,
  category: true,
  createdAt: true,
} as const;

export const clientProfileSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  status: true,
  category: true,
  companyName: true,
  enabledServices: true,
  extraFields: true,
  addressStreet: true,
  addressUnit: true,
  addressCity: true,
  addressState: true,
  addressZip: true,
  feinNumber: true,
  fileNumber: true,
} as const;

export type ClientListItem = {
  id: string;
  name: string;
  companyName?: string;
  email: string | null;
  phone: string | null;
  status: string;
  category: ClientCategory;
  createdAt?: string | Date;
};

export async function getClientsList(options?: {
  category?: ClientCategory;
  search?: string;
  limit?: number;
}): Promise<ClientListItem[]> {
  const search = options?.search?.trim();

  return prisma.client.findMany({
    where: {
      ...(options?.category ? { category: options.category } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { companyName: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    select: clientListSelect,
    orderBy: { name: "asc" },
    take: options?.limit,
  });
}
