import { zonedDateParts } from "@/lib/timezone";

export const HOLIDAY_YEARS = [2026, 2027, 2028, 2029, 2030] as const;

export type HolidayYear = (typeof HOLIDAY_YEARS)[number];

export const DEFAULT_HOLIDAY_YEAR: HolidayYear = 2026;

export const HOLIDAY_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export type HolidayStatus = "Past" | "Today" | "Upcoming";

export type HolidayRecord = {
  id: string;
  year: number;
  name: string;
  date: string;
  sortOrder: number;
};

export type HolidayView = HolidayRecord & {
  day: string;
  status: HolidayStatus;
  when: string;
  daysUntil: number;
  month: number;
  monthLabel: string;
};

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

export function isHolidayYear(value: number): value is HolidayYear {
  return HOLIDAY_YEARS.includes(value as HolidayYear);
}

export function holidayCalendarCacheKey(year: number) {
  return `pto-holidays:${year}`;
}

export function parseHolidayYear(
  value: string | null | undefined,
  fallback: HolidayYear = DEFAULT_HOLIDAY_YEAR,
): HolidayYear | null {
  if (value === null || value === undefined || value === "") return fallback;
  const year = Number(value);
  return isHolidayYear(year) ? year : null;
}

export function parseIsoDate(value: string) {
  const match = value.trim().match(HOLIDAY_DATE_RE);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day, date, iso: `${year}-${pad2(month)}-${pad2(day)}` };
}

export function sortOrderFromDate(iso: string) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return 0;
  return parsed.year * 10000 + parsed.month * 100 + parsed.day;
}

function weekdayIndex(year: number, month: number, day: number) {
  return new Date(year, month - 1, day).getDay();
}

function toParts(year: number, month: number, day: number) {
  return {
    year,
    month,
    day,
    iso: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

function addDays(year: number, month: number, day: number, delta: number) {
  const next = new Date(year, month - 1, day + delta);
  return toParts(next.getFullYear(), next.getMonth() + 1, next.getDate());
}

function observedFixed(year: number, month: number, day: number) {
  const weekday = weekdayIndex(year, month, day);
  if (weekday === 6) return addDays(year, month, day, -1);
  if (weekday === 0) return addDays(year, month, day, 1);
  return toParts(year, month, day);
}

function nthWeekday(year: number, month: number, weekday: number, n: number) {
  const firstWeekday = weekdayIndex(year, month, 1);
  const day = 1 + ((weekday - firstWeekday + 7) % 7) + (n - 1) * 7;
  return toParts(year, month, day);
}

function lastWeekday(year: number, month: number, weekday: number) {
  const last = new Date(year, month, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return toParts(year, month, last.getDate() - offset);
}

type SeedHoliday = {
  name: string;
  date: string;
};

function namedObserved(
  name: string,
  official: { iso: string },
  observed: { iso: string },
): SeedHoliday {
  return {
    name: official.iso === observed.iso ? name : `${name} (Observed)`,
    date: observed.iso,
  };
}

/** US federal holidays plus the Friday after Thanksgiving, using observed weekday rules. */
export function commemorativeHolidays(year: number): SeedHoliday[] {
  const newYearOfficial = toParts(year, 1, 1);
  const juneteenthOfficial = toParts(year, 6, 19);
  const independenceOfficial = toParts(year, 7, 4);
  const veteransOfficial = toParts(year, 11, 11);
  const christmasOfficial = toParts(year, 12, 25);
  const thanksgiving = nthWeekday(year, 11, 4, 4);

  return [
    namedObserved("New Year's Day", newYearOfficial, observedFixed(year, 1, 1)),
    { name: "Martin Luther King Jr. Day", date: nthWeekday(year, 1, 1, 3).iso },
    { name: "Presidents' Day", date: nthWeekday(year, 2, 1, 3).iso },
    { name: "Memorial Day", date: lastWeekday(year, 5, 1).iso },
    namedObserved("Juneteenth", juneteenthOfficial, observedFixed(year, 6, 19)),
    namedObserved(
      "Independence Day",
      independenceOfficial,
      observedFixed(year, 7, 4),
    ),
    { name: "Labor Day", date: nthWeekday(year, 9, 1, 1).iso },
    { name: "Columbus Day", date: nthWeekday(year, 10, 1, 2).iso },
    namedObserved("Veterans Day", veteransOfficial, observedFixed(year, 11, 11)),
    { name: "Thanksgiving Day", date: thanksgiving.iso },
    {
      name: "Day after Thanksgiving",
      date: addDays(thanksgiving.year, thanksgiving.month, thanksgiving.day, 1).iso,
    },
    namedObserved("Christmas Day", christmasOfficial, observedFixed(year, 12, 25)),
  ];
}

export function defaultHolidaysForYear(year: number) {
  const seeded = [
    ...commemorativeHolidays(year),
    ...commemorativeHolidays(year + 1),
  ].filter((holiday) => holiday.date.startsWith(`${year}-`));

  const unique = new Map<string, SeedHoliday>();
  for (const holiday of seeded) {
    unique.set(`${holiday.date}:${holiday.name}`, holiday);
  }

  return [...unique.values()]
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name))
    .map((holiday) => ({
      year,
      name: holiday.name,
      date: holiday.date,
      sortOrder: sortOrderFromDate(holiday.date),
    }));
}

function startOfToday() {
  const parts = zonedDateParts(new Date());
  return new Date(parts.year, parts.month - 1, parts.day);
}

export function daysUntilDate(iso: string, today = startOfToday()) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return 0;
  return Math.round((parsed.date.getTime() - today.getTime()) / 86_400_000);
}

export function holidayStatus(daysUntil: number): HolidayStatus {
  if (daysUntil < 0) return "Past";
  if (daysUntil === 0) return "Today";
  return "Upcoming";
}

export function holidayWhenLabel(daysUntil: number) {
  if (daysUntil === 0) return "Today";
  if (daysUntil === 1) return "Tomorrow";
  if (daysUntil === -1) return "Yesterday";
  if (daysUntil > 1) return `In ${daysUntil} days`;
  return `${Math.abs(daysUntil)} days ago`;
}

export function formatHolidayDate(iso: string) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return iso || "—";
  return `${MONTH_LABELS[parsed.month - 1]} ${parsed.day}, ${parsed.year}`;
}

export function holidayWeekday(iso: string) {
  const parsed = parseIsoDate(iso);
  if (!parsed) return "—";
  return WEEKDAYS[parsed.date.getDay()] ?? "—";
}

export function enrichHoliday(
  holiday: HolidayRecord,
  today = startOfToday(),
): HolidayView {
  const parsed = parseIsoDate(holiday.date);
  const daysUntil = daysUntilDate(holiday.date, today);
  const month = parsed?.month ?? 1;

  return {
    ...holiday,
    day: holidayWeekday(holiday.date),
    status: holidayStatus(daysUntil),
    when: holidayWhenLabel(daysUntil),
    daysUntil,
    month,
    monthLabel: MONTH_LABELS[month - 1] ?? "January",
  };
}

export function groupHolidaysByMonth(holidays: HolidayView[]) {
  const groups: Array<{ month: number; monthLabel: string; holidays: HolidayView[] }> = [];

  for (const holiday of holidays) {
    const last = groups[groups.length - 1];
    if (last && last.month === holiday.month) {
      last.holidays.push(holiday);
    } else {
      groups.push({
        month: holiday.month,
        monthLabel: holiday.monthLabel,
        holidays: [holiday],
      });
    }
  }

  return groups;
}

export function holidayStats(holidays: HolidayView[]) {
  const upcoming = holidays.filter((holiday) => holiday.status === "Upcoming");
  const today = holidays.filter((holiday) => holiday.status === "Today");
  const past = holidays.filter((holiday) => holiday.status === "Past");
  const next = today[0] ?? upcoming[0] ?? null;

  return {
    total: holidays.length,
    upcoming: upcoming.length,
    today: today.length,
    past: past.length,
    next,
  };
}
