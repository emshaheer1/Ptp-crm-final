const { PrismaClient } = require("@prisma/client");
const p = new PrismaClient();

async function timed(label, fn) {
  const t = Date.now();
  try {
    const result = await fn();
    console.log(label, Date.now() - t + "ms", typeof result === "number" ? result : "");
    return result;
  } catch (e) {
    console.error(label, "ERR", e.message, Date.now() - t + "ms");
  }
}

async function main() {
  await timed("connect/client.count", () => p.client.count());
  await timed("taxTracker.count", () => p.taxTrackerRecord.count());
  await timed("workLog.count", () => p.additionalWorkLog.count());
  await timed("franchise.count", () => p.franchiseTaxTrackerRecord.count());
  await timed("taxTracker.2026.full", () =>
    p.taxTrackerRecord.findMany({ where: { year: 2026 } }).then((r) => r.length),
  );
  await timed("workLog.2026.full", () =>
    p.additionalWorkLog.findMany({ where: { year: 2026 } }).then((r) => r.length),
  );
  await timed("sync-ish taxDeadlines", () =>
    p.taxDeadline.findMany({
      where: { status: { not: "FILED" } },
      take: 500,
    }).then((r) => r.length),
  );
}

main()
  .catch(console.error)
  .finally(() => p.$disconnect());
