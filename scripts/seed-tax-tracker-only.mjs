/**
 * Replace Tax Tracker rows from prisma/data/tax-tracker.json
 * without wiping users, clients, or other CRM data.
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();
const dataPath = path.join(__dirname, "..", "prisma", "data", "tax-tracker.json");

function yearFromRecordDate(recordDate) {
  const match = recordDate.trim().match(/(?:^|\D)(\d{2}|\d{4})\s*$/);
  if (!match) return 2026;
  const year = match[1].length === 2 ? 2000 + Number(match[1]) : Number(match[1]);
  return year >= 2023 && year <= 2030 ? year : 2026;
}

async function main() {
  const rows = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  const clients = await prisma.client.findMany({ select: { id: true, name: true } });
  const clientByName = new Map(clients.map((c) => [c.name.toLowerCase(), c.id]));

  await prisma.taxTrackerRecord.deleteMany();

  const orderByYear = new Map();
  await prisma.taxTrackerRecord.createMany({
    data: rows.map((row) => {
      const year = yearFromRecordDate(row.recordDate ?? "");
      const sortOrder = (orderByYear.get(year) ?? 0) + 1;
      orderByYear.set(year, sortOrder);

      return {
        year,
        sortOrder,
        efileDateUsama: row.efileDateUsama ?? "",
        efileStatus: row.efileStatus ?? "",
        recordDate: row.recordDate ?? "",
        clientName: row.clientName ?? "",
        clientId: clientByName.get((row.clientName ?? "").toLowerCase()) ?? null,
        taxForm: row.taxForm ?? "",
        extension: row.extension ?? "",
        locationLink: row.locationLink ?? "",
        dataEnteredInSoftware: row.dataEnteredInSoftware ?? "",
        enteredBy: row.enteredBy ?? "",
        tr2025Status: row.tr2025Status ?? "",
        notesByPreparer: row.notesByPreparer ?? "",
        invoiceAmount: row.invoiceAmount ?? "",
        readyForReview: row.readyForReview ?? "",
        notesByReviewer: row.notesByReviewer ?? "",
        dateOfReview: row.dateOfReview ?? "",
        paymentReceived: row.paymentReceived ?? "",
        returnCompleted: row.returnCompleted ?? "",
        form8879Signed: row.form8879Signed ?? "",
        efilled: row.efilled ?? "",
      };
    }),
  });

  const count = await prisma.taxTrackerRecord.count();
  console.log(`Loaded ${count} tax tracker records into the database.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
