const ANNUAL_REPORT_TRACKER_FIELD_KEYS = [
  "companyName",
  "owner",
  "status",
  "fileNumber",
  "incorporationDate",
  "lastFiled",
  "state",
  "registerAgent",
  "dueDate",
  "notes",
] as const;

export const ANNUAL_REPORT_STATUS_OPTIONS = [
  "Active",
  "Involuntary Dissolution",
  "NGS",
  "Dissolved",
] as const;

export const ANNUAL_REPORT_STATE_OPTIONS = [
  "IL", "CA", "DE", "IN", "MI", "MN", "NJ",
] as const;

export type AnnualReportTrackerFieldKey = (typeof ANNUAL_REPORT_TRACKER_FIELD_KEYS)[number];

type AnnualReportTrackerColumn = {
  key: AnnualReportTrackerFieldKey;
  label: string;
  minWidth: number;
  sticky?: boolean;
  wrap?: boolean;
  table?: boolean;
};

export const ANNUAL_REPORT_TRACKER_COLUMNS: AnnualReportTrackerColumn[] = [
  { key: "companyName", label: "Business Name", minWidth: 220, sticky: true },
  { key: "owner", label: "Owner / Partner", minWidth: 180 },
  { key: "status", label: "Status", minWidth: 180 },
  { key: "fileNumber", label: "File Number", minWidth: 140 },
  { key: "incorporationDate", label: "Incorporation Date", minWidth: 160 },
  { key: "lastFiled", label: "Last Filed", minWidth: 130 },
  { key: "state", label: "State", minWidth: 80, table: false },
  { key: "registerAgent", label: "Registered Agent", minWidth: 280, wrap: true },
  { key: "dueDate", label: "Filing Target", minWidth: 140 },
  { key: "notes", label: "Notes", minWidth: 240, wrap: true },
];

export const ANNUAL_REPORT_TABLE_COLUMNS = ANNUAL_REPORT_TRACKER_COLUMNS.filter(
  (column) => column.table !== false,
);

export const ANNUAL_REPORT_TRACKER_EMPTY_FORM: Record<AnnualReportTrackerFieldKey, string> = {
  companyName: "",
  owner: "",
  status: "",
  fileNumber: "",
  incorporationDate: "",
  lastFiled: "",
  state: "",
  registerAgent: "",
  dueDate: "",
  notes: "",
};

/** Filing target is exactly one year after last filed. */
export function dueDateFromLastFiled(lastFiled: string): string | null {
  const value = lastFiled.trim();
  if (!value) return "";

  const parts = parseFlexibleDate(value);
  if (parts) {
    const year = parts.year + 1;
    const lastDay = new Date(year, parts.month, 0).getDate();
    return formatMonthDayYearParts({
      month: parts.month,
      day: Math.min(parts.day, lastDay),
      year,
    });
  }

  const yearOnly = value.match(/^(\d{4})$/);
  if (yearOnly) return String(Number(yearOnly[1]) + 1);

  const trailingYear = value.match(/^(.*?)(\d{4})\s*$/);
  if (trailingYear) {
    return `${trailingYear[1]}${Number(trailingYear[2]) + 1}`;
  }

  return null;
}

export const ANNUAL_REPORT_TRACKER_CACHE_KEY = "workflow:annual-report-tracker:v3";

export const ANNUAL_REPORT_DATE_FIELDS = new Set<AnnualReportTrackerFieldKey>([
  "incorporationDate",
  "lastFiled",
  "dueDate",
]);

type DateParts = { month: number; day: number; year: number };

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function formatMonthDayYearParts(parts: DateParts) {
  return `${pad2(parts.month)}/${pad2(parts.day)}/${parts.year}`;
}

function parseFlexibleDate(value: string): DateParts | null {
  const raw = value.trim();
  if (!raw) return null;

  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slash) {
    const month = Number(slash[1]);
    const day = Number(slash[2]);
    let year = Number(slash[3]);
    if (slash[3].length === 2) year += year >= 70 ? 1900 : 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { month, day, year };
    }
  }

  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { month, day, year };
    }
  }

  if (/^\d{4}$/.test(raw)) return null;

  const cleaned = raw
    .replace(/(\d+)(st|nd|rd|th)\b/gi, "$1")
    .replace(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+/i, "");
  const parsed = Date.parse(cleaned);
  if (Number.isNaN(parsed)) return null;

  const date = new Date(parsed);
  if (Number.isNaN(date.getTime())) return null;

  return {
    month: date.getMonth() + 1,
    day: date.getDate(),
    year: date.getFullYear(),
  };
}

/** Format a date string as MM/DD/YYYY. Returns null when the value is not a date. */
export function formatMonthDayYear(value: string): string | null {
  const parts = parseFlexibleDate(value);
  if (!parts) return null;
  return formatMonthDayYearParts(parts);
}

const PRESERVE_CASE_FIELDS = new Set<AnnualReportTrackerFieldKey>([
  "status",
  "fileNumber",
  "state",
]);

export function formatAnnualReportField(key: AnnualReportTrackerFieldKey, value: string): string {
  if (!value) return value;
  if (ANNUAL_REPORT_DATE_FIELDS.has(key)) {
    return formatMonthDayYear(value) ?? value.trim();
  }
  if (PRESERVE_CASE_FIELDS.has(key)) return value.trim();
  return toProfessionalCase(value);
}

const US_STATE_CODES = new Set([
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA",
  "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ",
  "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT",
  "VA", "WA", "WV", "WI", "WY", "DC",
]);

/** First letter of each word uppercase, remaining letters lowercase. Keeps state codes like CA. */
export function toProfessionalCase(value: string): string {
  if (!value) return value;

  return value.replace(/[A-Za-z][A-Za-z']*/g, (word) => {
    if (word.length === 2 && US_STATE_CODES.has(word.toUpperCase())) {
      return word.toUpperCase();
    }
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

