import { prisma } from "@/lib/prisma";
import { normalizeUsername } from "@/lib/username";

/** Resolve DB user id — session ids go stale after reseed; fall back to username. */
export async function resolveSessionUserId(user: { id: string; username?: string | null }) {
  const byId = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true },
  });
  if (byId) return byId.id;

  const username = normalizeUsername(user.username);
  if (!username) return null;

  const byUsername = await prisma.user.findUnique({
    where: { username },
    select: { id: true },
  });

  return byUsername?.id ?? null;
}
