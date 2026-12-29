/**
 * Regenerates prisma/data/franchise-tax-tracker.json from the Excel workbook.
 * Usage: node scripts/import-franchise-tax-tracker.mjs [path-to-xlsx]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultExcelPath = path.resolve(
  process.env.USERPROFILE ?? "",
  "Desktop",
  "Book1.xlsx",
);
const excelPath = process.argv[2] ?? defaultExcelPath;
const outputPath = path.join(__dirname, "..", "prisma", "data", "franchise-tax-tracker.json");

const workbook = XLSX.readFile(excelPath, { cellDates: true, cellNF: true });
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1:J24");
const headerRow = 1;
const dataStartRow = 2;

function cellText(rowIndex, colIndex) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
  const cell = sheet[address];
  if (!cell) return "";

  if (cell.w != null) return String(cell.w).trim();

  if (cell.v instanceof Date) {
    const d = cell.v;
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
  }

  if (cell.v === undefined || cell.v === null || cell.v === 0) return "";
  return String(cell.v).trim();
}

const records = [];

for (let rowIndex = dataStartRow; rowIndex <= range.e.r; rowIndex++) {
  const fields = {
    companyName: cellText(rowIndex, 0),
    status: cellText(rowIndex, 1),
    extension: cellText(rowIndex, 2),
    taxpayerNum: cellText(rowIndex, 3),
    webfileNumber: cellText(rowIndex, 4),
    accountStatus: cellText(rowIndex, 5),
    filingStatus: cellText(rowIndex, 6),
    payment: cellText(rowIndex, 7),
    comments: cellText(rowIndex, 8),
    additionalNotes: cellText(rowIndex, 9),
  };

  const hasData = Object.values(fields).some((value) => value !== "");
  if (!hasData) continue;

  records.push({
    sortOrder: records.length + 1,
    ...fields,
  });
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(records, null, 2));
console.log(`Imported ${records.length} records from ${excelPath}`);
console.log(`Written to ${outputPath}`);
