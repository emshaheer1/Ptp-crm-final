/**
 * Regenerates prisma/data/annual-report-tracker.json from Sheet5.
 * Skips Years Since Last Filed, Days Remaining, and Filing Alert / Remarks.
 * Usage: node scripts/import-annual-report-tracker.mjs [path-to-xlsx]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultExcelPath = "d:\\Annual Report Tracker 2026 Fixed_ 2.xlsx";
const excelPath = process.argv[2] ?? defaultExcelPath;
const outputPath = path.join(__dirname, "..", "prisma", "data", "annual-report-tracker.json");

const workbook = XLSX.readFile(excelPath, { cellDates: true, cellNF: true });
const sheetName = workbook.SheetNames.find((name) => name === "Sheet5");
if (!sheetName) {
  throw new Error("Sheet5 was not found in the workbook.");
}
const sheet = workbook.Sheets[sheetName];
const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1");

function cellText(rowIndex, colIndex) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
  const cell = sheet[address];
  if (!cell) return "";

  if (cell.w != null) {
    return String(cell.w)
      .replace(/\r\n|\r|\n/g, " ")
      .replace(/\s+/g, " ")
      .replace(/^"|"$/g, "")
      .trim();
  }

  if (cell.v instanceof Date) {
    const date = cell.v;
    return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()}`;
  }

  if (cell.v === undefined || cell.v === null || cell.v === "") return "";
  return String(cell.v)
    .replace(/\r\n|\r|\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function statusLabel(value) {
  const key = value.trim().toUpperCase();
  if (!key) return "";
  if (key === "ACTIVE") return "Active";
  if (key === "INVOLUNTARY DISSOLUTION") return "Involuntary Dissolution";
  if (key === "NGS") return "NGS";
  if (key === "DISSOLVED") return "Dissolved";
  return value.trim();
}

const records = [];

for (let rowIndex = 1; rowIndex <= range.e.r; rowIndex++) {
  const fields = {
    companyName: cellText(rowIndex, 0),
    owner: cellText(rowIndex, 1),
    status: statusLabel(cellText(rowIndex, 2)),
    fileNumber: cellText(rowIndex, 3),
    incorporationDate: cellText(rowIndex, 4),
    lastFiled: cellText(rowIndex, 5),
    state: cellText(rowIndex, 7).toUpperCase(),
    registerAgent: cellText(rowIndex, 8),
    notes: cellText(rowIndex, 9),
    dueDate: cellText(rowIndex, 10),
  };

  if (!fields.companyName) continue;

  records.push({
    sortOrder: records.length + 1,
    ...fields,
  });
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(records, null, 2));
console.log(`Imported ${records.length} records from ${excelPath} (${sheetName})`);
console.log(`Written to ${outputPath}`);
