/**
 * Regenerates prisma/data/additional-work-log.json from the Excel workbook.
 * Preserves displayed cell text exactly as shown in Excel (same-to-same import).
 * Usage: node scripts/import-additional-work-log.mjs [path-to-xlsx]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultExcelPath = path.resolve(
  process.env.USERPROFILE ?? "",
  "Desktop",
  "Additional Worklog.xlsx"
);
const excelPath = process.argv[2] ?? defaultExcelPath;
const outputPath = path.join(__dirname, "..", "prisma", "data", "additional-work-log.json");

const workbook = XLSX.readFile(excelPath, { cellDates: true, cellNF: true });
const sheet = workbook.Sheets[workbook.SheetNames[0]];
const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1:J1");
const dataStartRow = 3; // Excel row 4 (0-based index 3) is first data row after headers

function cellText(rowIndex, colIndex) {
  const address = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
  const cell = sheet[address];
  if (!cell) return "";

  if (cell.w != null) return String(cell.w).trim();

  if (cell.v instanceof Date) {
    const d = cell.v;
    return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
  }

  if (cell.v === undefined || cell.v === null) return "";
  return String(cell.v).trim();
}

const records = [];

for (let rowIndex = dataStartRow; rowIndex <= range.e.r; rowIndex++) {
  const fields = {
    workDate: cellText(rowIndex, 1),
    personnel: cellText(rowIndex, 2),
    clientName: cellText(rowIndex, 3),
    descriptionOfWork: cellText(rowIndex, 4),
    amountPaidByPta: cellText(rowIndex, 5),
    billingStatus: cellText(rowIndex, 6),
    invoiceStatus: cellText(rowIndex, 7),
    invoiceAmountPta: cellText(rowIndex, 8),
    remarks: cellText(rowIndex, 9),
  };

  const hasData = Object.values(fields).some((value) => value !== "");
  if (!hasData) continue;

  records.push({
    sortOrder: rowIndex - dataStartRow + 1,
    ...fields,
    remarks: fields.remarks || null,
  });
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(records, null, 2));
console.log(`Imported ${records.length} records from ${excelPath}`);
console.log(`Written to ${outputPath}`);
