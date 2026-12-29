/**
 * Replace Franchise Tax Tracker rows from prisma/data/franchise-tax-tracker.json
 * without wiping users, clients, or other CRM data.
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();
const dataPath = path.join(__dirname, "..", "prisma", "data", "franchise-tax-tracker.json");
const YEAR = 2026;

async function main() {
  const rows = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  const clients = await prisma.client.findMany({ select: { id: true, name: true } });
  const clientByName = new Map(clients.map((c) => [c.name.toLowerCase(), c.id]));

  await prisma.franchiseTaxTrackerRecord.deleteMany({ where: { year: YEAR } });

  await prisma.franchiseTaxTrackerRecord.createMany({
    data: rows.map((row) => ({
      year: YEAR,
      sortOrder: row.sortOrder,
      companyName: row.companyName ?? "",
      clientId: clientByName.get((row.companyName ?? "").toLowerCase()) ?? null,
      status: row.status ?? "",
      extension: row.extension ?? "",
      taxpayerNum: row.taxpayerNum ?? "",
      webfileNumber: row.webfileNumber ?? "",
      accountStatus: row.accountStatus ?? "",
      filingStatus: row.filingStatus ?? "",
      payment: row.payment ?? "",
      comments: row.comments ?? "",
      additionalNotes: row.additionalNotes ?? "",
    })),
  });

  const count = await prisma.franchiseTaxTrackerRecord.count({ where: { year: YEAR } });
  console.log(`Loaded ${count} franchise tax tracker records into the database.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
