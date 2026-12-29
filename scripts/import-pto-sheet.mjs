/**
 * Regenerates prisma/data/pto-sheet.json from the Office Staff PTO workbook.
 * Usage: node scripts/import-pto-sheet.mjs [path-to-xlsx]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultExcelPath = path.resolve(
  process.env.USERPROFILE ?? "",
  "Desktop",
  "Office Staff PTO Sheet .xlsx",
);
const excelPath = process.argv[2] ?? defaultExcelPath;
const outputPath = path.join(__dirname, "..", "prisma", "data", "pto-sheet.json");

const POLICY_TITLE =
  "PTO (Paid Time Off Policy) for Premium Tax Accounting Staff starting 2025";

const POLICY_LINES = [
  "[10:23 AM, 1/23/2025] Usama: Starting January 2025, We are implementing a PTO System (Paid Time Off) - All Employees who have worked with us for over 120 days (4 months) will begin accruing Paid Time Hours of 7 days or 56 Hours in a year. These will be like paid vacations, and can also be used for sick days or personal days off -",
  "[10:24 AM, 1/23/2025] Usama: Lovina and Dawood will start accruing them in April -",
  "[10:24 AM, 1/23/2025] Usama: Rest Rafiq Bhai, Saira, Neelam and Masooma are all part of it -",
  "[10:25 AM, 1/23/2025] Usama: Please try to submit request for vacation at least 2 weeks before - For sick Days - I know it can not be an early request ;) lol",
  "[10:29 AM, 1/23/2025] Usama: Other than that - We will give the following days paid days off:",
  "1) New Year",
  "2) 4th of July",
  "3) Christmas Day",
  "4) Eid Ul- Fitr",
  "5) Eid Ul Adha",
  "6) 9th Day of Moharram",
  "7) 10th Moharram",
  "Please private me privately if you have any questions or concern",
];

const PAID_HOLIDAYS = [
  "New Year",
  "4th of July",
  "Christmas Day",
  "Eid Ul-Fitr",
  "Eid Ul Adha",
  "9th Day of Moharram",
  "10th Moharram",
];

function normalizeStaffName(name) {
  return String(name).replace(/Dawood\s*-\s*external/i, "Dawood").trim();
}

function cellText(sheet, rowIndex, colIndex) {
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

function isSummaryRow(label) {
  return (
    label === "Total Hours Max" ||
    label === "Total Applied" ||
    label === "Remaining"
  );
}

function findSummaryValue(sheet, rowIndex, label) {
  for (let col = 0; col <= 6; col++) {
    if (cellText(sheet, rowIndex, col) === label) {
      return cellText(sheet, rowIndex, col + 1);
    }
  }
  return "";
}

function parseEmployeeSheet(sheet, year) {
  const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1");
  const blocks = [];
  let current = null;

  for (let rowIndex = 0; rowIndex <= range.e.r; rowIndex++) {
    const col1 = cellText(sheet, rowIndex, 1);
    const col2 = cellText(sheet, rowIndex, 2);
    const col3 = cellText(sheet, rowIndex, 3);
    const col4 = cellText(sheet, rowIndex, 4);
    const col5 = cellText(sheet, rowIndex, 5);
    const col6 = cellText(sheet, rowIndex, 6);

    if (col1 && col5 === "Effective Date:" && col6) {
      current = {
        year: Number(year),
        staffName: normalizeStaffName(col1),
        effectiveDate: col6,
        sortOrder: blocks.length + 1,
        totalHoursMax: "56",
        totalApplied: "0",
        remaining: "56",
        entries: [],
      };
      blocks.push(current);
      continue;
    }

    if (!current) continue;

    let summaryLabelCol = -1;
    for (let col = 0; col <= 6; col++) {
      const text = cellText(sheet, rowIndex, col);
      if (text === "Total Hours Max") {
        summaryLabelCol = col;
        break;
      }
    }

    if (summaryLabelCol >= 0) {
      current.totalHoursMax = cellText(sheet, rowIndex, summaryLabelCol + 1) || "56";
      current.totalApplied =
        findSummaryValue(sheet, rowIndex + 1, "Total Applied") || "0";
      current.remaining =
        findSummaryValue(sheet, rowIndex + 2, "Remaining") || "0";
      current = null;
      continue;
    }

    if (col1 === "Date" && col2 === "Hours") continue;
    if (!col1 || isSummaryRow(col1) || isSummaryRow(col2)) continue;

    const hasEntryData = col1 || col2 || col3 || col4;
    if (!hasEntryData) continue;

    if (col1 === "0" && !col2 && !col3) continue;

    current.entries.push({
      sortOrder: current.entries.length + 1,
      ptoDate: col1,
      hours: col2,
      approvedBy: col3,
      reason: col4,
    });
  }

  return blocks;
}

const workbook = XLSX.readFile(excelPath, { cellDates: true, cellNF: true });
const years = {};

for (const sheetName of workbook.SheetNames) {
  if (!/^\d{4}$/.test(sheetName.trim())) continue;
  years[sheetName] = parseEmployeeSheet(workbook.Sheets[sheetName], sheetName);
}

if (workbook.Sheets.Sheet2) {
  const sairaBlocks = parseEmployeeSheet(workbook.Sheets.Sheet2, "2025");
  if (!years["2025"]) years["2025"] = [];
  for (const block of sairaBlocks) {
    if (!years["2025"].some((b) => b.staffName === block.staffName)) {
      years["2025"].push(block);
    }
  }
}

const payload = {
  policyTitle: POLICY_TITLE,
  policyLines: POLICY_LINES,
  paidHolidays: PAID_HOLIDAYS,
  years,
};

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2));

const blockCount = Object.values(years).reduce((sum, blocks) => sum + blocks.length, 0);
const entryCount = Object.values(years).reduce(
  (sum, blocks) => sum + blocks.reduce((s, b) => s + b.entries.length, 0),
  0,
);

console.log(`Imported ${blockCount} staff blocks (${entryCount} entries) from ${excelPath}`);
console.log(`Written to ${outputPath}`);
