import { prisma } from "@/lib/prisma";
import { computePtoBlockTotals } from "@/lib/pto-sheet";

/** Recalculate totalApplied and remaining from current table entry hours. */
export async function recalculatePtoBlockTotals(blockId: string) {
  const block = await prisma.ptoStaffBlock.findUnique({
    where: { id: blockId },
    include: { entries: { select: { hours: true } } },
  });
  if (!block) return null;

  const totals = computePtoBlockTotals(
    block.totalHoursMax,
    block.entries.map((e) => e.hours),
  );

  return prisma.ptoStaffBlock.update({
    where: { id: blockId },
    data: totals,
    include: { entries: { orderBy: { sortOrder: "asc" } } },
  });
}
