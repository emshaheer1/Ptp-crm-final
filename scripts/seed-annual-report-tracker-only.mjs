/**
 * Replace Annual Report Tracker rows from prisma/data/annual-report-tracker.json
 * without wiping users, clients, or other CRM data.
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();
const dataPath = path.join(__dirname, "..", "prisma", "data", "annual-report-tracker.json");
const YEAR = 2026;

async function main() {
  const rows = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  const clients = await prisma.client.findMany({
    select: { id: true, name: true, companyName: true },
  });
  const clientByName = new Map();
  for (const client of clients) {
    if (client.name.trim()) clientByName.set(client.name.trim().toLowerCase(), client.id);
    if (client.companyName.trim()) {
      clientByName.set(client.companyName.trim().toLowerCase(), client.id);
    }
  }

  const existing = await prisma.annualReportTrackerRecord.findMany({ select: { id: true } });
  if (existing.length) {
    await prisma.customTableFieldValue.deleteMany({
      where: { recordId: { in: existing.map((row) => row.id) } },
    });
  }
  await prisma.annualReportTrackerRecord.deleteMany();

  await prisma.annualReportTrackerRecord.createMany({
    data: rows.map((row) => ({
      year: YEAR,
      sortOrder: row.sortOrder,
      companyName: row.companyName ?? "",
      clientId: clientByName.get((row.companyName ?? "").trim().toLowerCase()) ?? null,
      owner: row.owner ?? "",
      status: row.status ?? "",
      fileNumber: row.fileNumber ?? "",
      incorporationDate: row.incorporationDate ?? "",
      lastFiled: row.lastFiled ?? "",
      state: row.state ?? "",
      registerAgent: row.registerAgent ?? "",
      dueDate: row.dueDate ?? "",
      notes: row.notes ?? "",
    })),
  });

  const count = await prisma.annualReportTrackerRecord.count({ where: { year: YEAR } });
  console.log(`Loaded ${count} annual report tracker records into the database.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
