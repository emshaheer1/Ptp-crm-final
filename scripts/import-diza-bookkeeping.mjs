import { PrismaClient } from "@prisma/client";
import XLSX from "xlsx";

const prisma = new PrismaClient();
const workbookPath =
  process.argv[2] ?? "C:\\Users\\shaheer\\Desktop\\tasks_dawood.xlsx";

function clean(value) {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

async function main() {
  const workbook = XLSX.readFile(workbookPath, { cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("The workbook does not contain a worksheet.");

  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: null,
    raw: false,
  });

  const headerIndex = rows.findIndex(
    (row) => clean(row[0]) === "S.No" && clean(row[1]) === "Task Name",
  );
  if (headerIndex === -1) {
    throw new Error("Could not locate the Diza bookkeeping table headers.");
  }

  const records = rows
    .slice(headerIndex + 1)
    .filter((row) => clean(row[0]) && clean(row[1]))
    .map((row) => ({
      serialNumber: Number(clean(row[0])),
      taskName: clean(row[1]),
      taskDescription: clean(row[2]),
      actionOwner: clean(row[3]),
      informationDependency: clean(row[4]),
      informationProvider: clean(row[5]) || null,
      dueDate: clean(row[6]),
    }));

  for (const record of records) {
    await prisma.dizaBookkeepingTask.upsert({
      where: { serialNumber: record.serialNumber },
      update: record,
      create: record,
    });
  }

  console.log(`Imported ${records.length} Diza bookkeeping tasks.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
