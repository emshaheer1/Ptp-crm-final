/**
 * Replace PTO Sheet data from prisma/data/pto-sheet.json
 */
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const prisma = new PrismaClient();
const dataPath = path.join(__dirname, "..", "prisma", "data", "pto-sheet.json");

async function main() {
  const payload = JSON.parse(fs.readFileSync(dataPath, "utf8"));

  await prisma.ptoEntry.deleteMany();
  await prisma.ptoStaffBlock.deleteMany();

  for (const [yearKey, blocks] of Object.entries(payload.years)) {
    const year = Number(yearKey);
    for (const block of blocks) {
      await prisma.ptoStaffBlock.create({
        data: {
          year,
          sortOrder: block.sortOrder,
          staffName: block.staffName,
          employeeEmail: block.employeeEmail ?? "",
          effectiveDate: block.effectiveDate ?? "",
          totalHoursMax: block.totalHoursMax ?? "56",
          totalApplied: block.totalApplied ?? "0",
          remaining: block.remaining ?? "56",
          entries: {
            create: (block.entries ?? []).map((entry) => ({
              sortOrder: entry.sortOrder,
              ptoDate: entry.ptoDate ?? "",
              hours: entry.hours ?? "",
              approvedBy: entry.approvedBy ?? "",
              reason: entry.reason ?? entry.notes ?? "",
            })),
          },
        },
      });
    }
  }

  const blockCount = await prisma.ptoStaffBlock.count();
  const entryCount = await prisma.ptoEntry.count();
  console.log(`Loaded ${blockCount} PTO staff blocks (${entryCount} entries).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
