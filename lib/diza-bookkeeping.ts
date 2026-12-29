export const DIZA_BOOKKEEPING_YEARS = [2025, 2026, 2027, 2028, 2029, 2030] as const;

export type DizaBookkeepingYear = (typeof DIZA_BOOKKEEPING_YEARS)[number];

export const DIZA_BOOKKEEPING_MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
] as const;

export type DizaBookkeepingMonth = (typeof DIZA_BOOKKEEPING_MONTHS)[number]["value"];

export function isDizaBookkeepingYear(value: number): value is DizaBookkeepingYear {
  return (DIZA_BOOKKEEPING_YEARS as readonly number[]).includes(value);
}

export function isDizaBookkeepingMonth(value: number): value is DizaBookkeepingMonth {
  return Number.isInteger(value) && value >= 1 && value <= 12;
}

export function parseDizaBookkeepingYear(
  value: string | null | undefined,
  fallback: DizaBookkeepingYear,
): DizaBookkeepingYear {
  const parsed = Number(value);
  return isDizaBookkeepingYear(parsed) ? parsed : fallback;
}

export function parseDizaBookkeepingMonth(
  value: string | null | undefined,
  fallback: DizaBookkeepingMonth,
): DizaBookkeepingMonth {
  const parsed = Number(value);
  return isDizaBookkeepingMonth(parsed) ? parsed : fallback;
}

export function defaultDizaBookkeepingYear(): DizaBookkeepingYear {
  const current = new Date().getFullYear();
  return isDizaBookkeepingYear(current) ? current : 2026;
}

export function defaultDizaBookkeepingMonth(): DizaBookkeepingMonth {
  return (new Date().getMonth() + 1) as DizaBookkeepingMonth;
}

export function dizaBookkeepingMonthLabel(month: number) {
  return DIZA_BOOKKEEPING_MONTHS.find((item) => item.value === month)?.label ?? String(month);
}

export function dizaBookkeepingCacheKey(year: number, month: number) {
  return `clients:diza:bookkeeping:${year}:${month}`;
}
