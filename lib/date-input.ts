/** HTML `type="date"` value: YYYY-MM-DD. */

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function isValidMonthDay(month: number, day: number) {
  return month >= 1 && month <= 12 && day >= 1 && day <= 31;
}

function expandYear(year: number, yearDigits: number) {
  if (yearDigits === 2) return 2000 + year;
  return year;
}

export function isDateFormField(key: string, label?: string) {
  const keyNorm = key.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  if (keyNorm.includes("updated") || keyNorm.includes("created")) return false;
  if (
    keyNorm === "lastfiled" ||
    keyNorm === "efilled" ||
    keyNorm === "incorporationdate"
  ) {
    return true;
  }
  if (keyNorm.includes("date")) return true;
  return /\bdates?\b/i.test(label ?? "");
}

export function toDateInputValue(value: string | null | undefined) {
  const raw = value?.trim() ?? "";
  if (!raw) return "";

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (iso) {
    const month = Number(iso[2]);
    const day = Number(iso[3]);
    if (!isValidMonthDay(month, day)) return "";
    return `${iso[1]}-${iso[2]}-${iso[3]}`;
  }

  const slash = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4})$/);
  if (slash) {
    const month = Number(slash[1]);
    const day = Number(slash[2]);
    if (!isValidMonthDay(month, day)) return "";
    const year = expandYear(Number(slash[3]), slash[3].length);
    return `${year}-${pad2(month)}-${pad2(day)}`;
  }

  const cleaned = raw
    .replace(/(\d+)(st|nd|rd|th)\b/gi, "$1")
    .replace(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\s+/i, "");
  const parsed = Date.parse(cleaned);
  if (Number.isNaN(parsed)) return "";
  const date = new Date(parsed);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function fromDateInputValue(value: string | null | undefined) {
  const raw = value?.trim() ?? "";
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return raw;
  const [, year, month, day] = match;
  return `${Number(month)}/${Number(day)}/${year}`;
}
