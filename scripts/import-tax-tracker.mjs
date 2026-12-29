/**
 * Regenerates prisma/data/tax-tracker.json from the Excel workbook.
 * Preserves displayed cell text exactly as shown in Excel.
 * Usage: node scripts/import-tax-tracker.mjs [path-to-xlsx]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultExcelPath = path.resolve(
  process.env.USERPROFILE ?? "",
  "Desktop",
  "2025 Tax Tracker .xlsx",
);
const excelPath = process.argv[2] ?? defaultExcelPath;
const outputPath = path.join(__dirname, "..", "prisma", "data", "tax-tracker.json");

const workbook = XLSX.readFile(excelPath, { cellDates: true, cellNF: true });
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1:S1");
const headerRow = 0;
const dataStartRow = 1;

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
    efileDateUsama: cellText(rowIndex, 0),
    efileStatus: cellText(rowIndex, 1),
    recordDate: cellText(rowIndex, 2),
    clientName: cellText(rowIndex, 3),
    taxForm: cellText(rowIndex, 4),
    extension: cellText(rowIndex, 5),
    locationLink: cellText(rowIndex, 6),
    dataEnteredInSoftware: cellText(rowIndex, 7),
    enteredBy: cellText(rowIndex, 8),
    tr2025Status: cellText(rowIndex, 9),
    notesByPreparer: cellText(rowIndex, 10),
    invoiceAmount: cellText(rowIndex, 11),
    readyForReview: cellText(rowIndex, 12),
    notesByReviewer: cellText(rowIndex, 13),
    dateOfReview: cellText(rowIndex, 14),
    paymentReceived: cellText(rowIndex, 15),
    returnCompleted: cellText(rowIndex, 16),
    form8879Signed: cellText(rowIndex, 17),
    efilled: cellText(rowIndex, 18),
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
