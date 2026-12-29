/**
 * Replace Additional Work Log rows from prisma/data/additional-work-log.json
 * without wiping users, clients, or other CRM data.
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();
const dataPath = path.join(__dirname, "..", "prisma", "data", "additional-work-log.json");

function yearFromWorkDate(workDate) {
  const match = workDate.trim().match(/(?:^|\D)(\d{4})\s*$/);
  return match ? Number(match[1]) : 2026;
}

async function main() {
  const rows = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  const clients = await prisma.client.findMany({ select: { id: true, name: true } });
  const clientByName = new Map(clients.map((c) => [c.name.toLowerCase(), c.id]));

  await prisma.additionalWorkLog.deleteMany();

  const orderByYear = new Map();
  await prisma.additionalWorkLog.createMany({
    data: rows.map((row) => {
      const year = yearFromWorkDate(row.workDate);
      const sortOrder = (orderByYear.get(year) ?? 0) + 1;
      orderByYear.set(year, sortOrder);

      return {
        year,
        sortOrder,
        workDate: row.workDate,
        personnel: row.personnel,
        clientName: row.clientName,
        clientId: clientByName.get(row.clientName.toLowerCase()) ?? null,
        descriptionOfWork: row.descriptionOfWork,
        amountPaidByPta: row.amountPaidByPta,
        billingStatus: row.billingStatus,
        invoiceStatus: row.invoiceStatus,
        invoiceAmountPta: row.invoiceAmountPta,
        remarks: row.remarks,
      };
    }),
  });

  const count = await prisma.additionalWorkLog.count();
  console.log(`Loaded ${count} additional work log records into the database.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
