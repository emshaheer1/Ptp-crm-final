import { unstable_cache } from "next/cache";
import { ClientCategory, Role } from "@prisma/client";
import { CACHE_TAGS, clientsListTag } from "@/lib/cache-tags";
import { getClientsList } from "@/lib/clients-data";
import { prisma } from "@/lib/prisma";

const REVALIDATE_SECONDS = 60;

export const getCachedClientsList = (category?: ClientCategory) =>
  unstable_cache(
    () => getClientsList({ category }),
    [clientsListTag(category), "clients-list-v6"],
    { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAGS.clients, clientsListTag(category)] }
  )();

const ASSIGNEE_ROLE_ORDER: Record<Role, number> = {
  [Role.ADMIN]: 0,
  [Role.MANAGER]: 1,
  [Role.EMPLOYEE]: 2,
};

export const getCachedTaskFormOptions = () =>
  unstable_cache(
    async () => {
      const [users, clients] = await Promise.all([
        prisma.user.findMany({
          where: {
            role: { in: [Role.ADMIN, Role.MANAGER, Role.EMPLOYEE] },
          },
          select: { id: true, firstName: true, username: true, role: true },
          orderBy: { firstName: "asc" },
        }),
        prisma.client.findMany({
          select: { id: true, name: true, companyName: true },
          orderBy: { name: "asc" },
        }),
      ]);
      users.sort(
        (a, b) =>
          ASSIGNEE_ROLE_ORDER[a.role] - ASSIGNEE_ROLE_ORDER[b.role] ||
          a.firstName.localeCompare(b.firstName),
      );
      return { users, clients };
    },
    ["task-form-options-all-roles-v2"],
    { revalidate: 120, tags: [CACHE_TAGS.taskFormOptions, CACHE_TAGS.clients] }
  )();

export function jsonCacheHeaders() {
  return {
    "Cache-Control": "private, max-age=30, stale-while-revalidate=120",
  };
}
