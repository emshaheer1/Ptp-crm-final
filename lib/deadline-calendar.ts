import {
  daysUntilDate,
  formatHolidayDate,
  groupHolidaysByMonth,
  holidayStatus,
  holidayWeekday,
  holidayWhenLabel,
  type HolidayStatus,
} from "@/lib/holidays";
import { DEADLINE_YEARS, type DeadlineYear } from "@/lib/workflow-years";

export const DEADLINE_CALENDAR_YEARS = DEADLINE_YEARS;
export type DeadlineCalendarYear = DeadlineYear;

export const DEADLINE_CALENDAR_CATEGORIES = [
  "individual",
  "business",
  "payroll",
  "custom",
] as const;

export type DeadlineCalendarCategory =
  (typeof DEADLINE_CALENDAR_CATEGORIES)[number];

export const DEADLINE_CALENDAR_CATEGORY_LABELS: Record<
  DeadlineCalendarCategory,
  string
> = {
  individual: "Individual",
  business: "Business",
  payroll: "Payroll",
  custom: "Custom",
};

export function isDeadlineCalendarCategory(
  value: string,
): value is DeadlineCalendarCategory {
  return (DEADLINE_CALENDAR_CATEGORIES as readonly string[]).includes(value);
}

export type DeadlineCalendarItem = {
  id: string;
  category: DeadlineCalendarCategory;
  categoryLabel: string;
  name: string;
  date: string;
  day: string;
  status: HolidayStatus;
  when: string;
  daysUntil: number;
  month: number;
  monthLabel: string;
  custom: boolean;
};

export type CalendarDeadlineRecord = {
  id: string;
  year: number;
  name: string;
  date: string;
  category: string;
};

type Recurrence =
  | { kind: "fixed"; month: number; day: number }
  | { kind: "quarterly"; dates: Array<{ month: number; day: number }> }
  | { kind: "monthly-day"; day: number }
  | { kind: "monthly-last" };

type DeadlineRule = {
  id: string;
  category: DeadlineCalendarCategory;
  name: string;
  recurrence: Recurrence;
};

const DEADLINE_RULES: DeadlineRule[] = [
  {
    id: "ind-1040-q1",
    category: "individual",
    name: "Form 1040 and first estimated tax payment",
    recurrence: { kind: "fixed", month: 4, day: 15 },
  },
  {
    id: "ind-est-q2",
    category: "individual",
    name: "Second estimated tax payment",
    recurrence: { kind: "fixed", month: 6, day: 15 },
  },
  {
    id: "ind-est-q3",
    category: "individual",
    name: "Third estimated tax payment",
    recurrence: { kind: "fixed", month: 9, day: 15 },
  },
  {
    id: "ind-est-q4",
    category: "individual",
    name: "Fourth estimated tax payment (prior year)",
    recurrence: { kind: "fixed", month: 1, day: 15 },
  },
  {
    id: "biz-1065-1120s",
    category: "business",
    name: "Calendar-year Form 1065 and 1120-S",
    recurrence: { kind: "fixed", month: 3, day: 15 },
  },
  {
    id: "biz-1120",
    category: "business",
    name: "Calendar-year Form 1120",
    recurrence: { kind: "fixed", month: 4, day: 15 },
  },
  {
    id: "biz-1065-1120s-ext",
    category: "business",
    name: "Extended Form 1065 / 1120-S",
    recurrence: { kind: "fixed", month: 9, day: 15 },
  },
  {
    id: "biz-1040-ext",
    category: "business",
    name: "Extended individual returns",
    recurrence: { kind: "fixed", month: 10, day: 15 },
  },
  {
    id: "biz-tx-franchise",
    category: "business",
    name: "Texas franchise tax",
    recurrence: { kind: "fixed", month: 5, day: 15 },
  },
  {
    id: "biz-tx-franchise-final",
    category: "business",
    name: "Texas franchise tax final filing",
    recurrence: { kind: "fixed", month: 11, day: 15 },
  },
  {
    id: "pay-941",
    category: "payroll",
    name: "Form 941",
    recurrence: {
      kind: "quarterly",
      dates: [
        { month: 1, day: 31 },
        { month: 4, day: 30 },
        { month: 7, day: 31 },
        { month: 10, day: 31 },
      ],
    },
  },
  {
    id: "pay-940",
    category: "payroll",
    name: "Form 940",
    recurrence: { kind: "fixed", month: 1, day: 31 },
  },
  {
    id: "pay-w2-w3",
    category: "payroll",
    name: "Form W-2 / W-3",
    recurrence: { kind: "fixed", month: 1, day: 31 },
  },
  {
    id: "pay-il-w2-w3",
    category: "payroll",
    name: "IL state W-2 / W-3",
    recurrence: { kind: "fixed", month: 1, day: 31 },
  },
  {
    id: "pay-suta",
    category: "payroll",
    name: "Unemployment / SUTA 340",
    recurrence: {
      kind: "quarterly",
      dates: [
        { month: 1, day: 31 },
        { month: 4, day: 30 },
        { month: 7, day: 31 },
        { month: 10, day: 31 },
      ],
    },
  },
  {
    id: "pay-sales-tax",
    category: "payroll",
    name: "Sales tax filing",
    recurrence: { kind: "monthly-day", day: 20 },
  },
  {
    id: "pay-payroll-monthly",
    category: "payroll",
    name: "Payroll monthly",
    recurrence: { kind: "monthly-last" },
  },
  {
    id: "pay-payroll-qtr",
    category: "payroll",
    name: "Payroll quarterly",
    recurrence: {
      kind: "quarterly",
      dates: [
        { month: 3, day: 31 },
        { month: 6, day: 30 },
        { month: 9, day: 30 },
        { month: 12, day: 31 },
      ],
    },
  },
  {
    id: "pay-tax-monthly",
    category: "payroll",
    name: "Payroll tax monthly",
    recurrence: { kind: "monthly-day", day: 15 },
  },
  {
    id: "pay-tax-qtr",
    category: "payroll",
    name: "Payroll tax quarterly",
    recurrence: {
      kind: "quarterly",
      dates: [
        { month: 1, day: 31 },
        { month: 4, day: 30 },
        { month: 7, day: 31 },
        { month: 10, day: 31 },
      ],
    },
  },
];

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

function isoDate(year: number, month: number, day: number) {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function lastDayOfMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function datesForRule(year: number, recurrence: Recurrence): string[] {
  if (recurrence.kind === "fixed") {
    return [isoDate(year, recurrence.month, recurrence.day)];
  }
  if (recurrence.kind === "quarterly") {
    return recurrence.dates.map((date) => isoDate(year, date.month, date.day));
  }
  if (recurrence.kind === "monthly-day") {
    return Array.from({ length: 12 }, (_, index) =>
      isoDate(year, index + 1, recurrence.day),
    );
  }
  return Array.from({ length: 12 }, (_, index) => {
    const month = index + 1;
    return isoDate(year, month, lastDayOfMonth(year, month));
  });
}

export function getDeadlineCalendarItems(
  year: number,
): DeadlineCalendarItem[] {
  const items: DeadlineCalendarItem[] = [];

  for (const rule of DEADLINE_RULES) {
    for (const date of datesForRule(year, rule.recurrence)) {
      const daysUntil = daysUntilDate(date);
      const month = Number(date.slice(5, 7));
      items.push({
        id: `${rule.id}:${date}`,
        category: rule.category,
        categoryLabel: DEADLINE_CALENDAR_CATEGORY_LABELS[rule.category],
        name: rule.name,
        date,
        day: holidayWeekday(date),
        status: holidayStatus(daysUntil),
        when: holidayWhenLabel(daysUntil),
        daysUntil,
        month,
        monthLabel: MONTH_LABELS[month - 1] ?? "January",
        custom: false,
      });
    }
  }

  return items.sort(
    (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
  );
}

export function groupDeadlineCalendarByMonth(items: DeadlineCalendarItem[]) {
  return groupHolidaysByMonth(
    items.map((item) => ({
      id: item.id,
      year: Number(item.date.slice(0, 4)),
      name: item.name,
      date: item.date,
      sortOrder: Number(item.date.replace(/-/g, "")),
      day: item.day,
      status: item.status,
      when: item.when,
      daysUntil: item.daysUntil,
      month: item.month,
      monthLabel: item.monthLabel,
    })),
  ).map((group) => ({
    month: group.month,
    monthLabel: group.monthLabel,
    items: items.filter((item) => item.month === group.month),
  }));
}

export function deadlineCalendarStats(items: DeadlineCalendarItem[]) {
  const upcoming = items.filter((item) => item.status === "Upcoming");
  const today = items.filter((item) => item.status === "Today");
  const past = items.filter((item) => item.status === "Past");
  const next = today[0] ?? upcoming[0] ?? null;

  return {
    total: items.length,
    upcoming: upcoming.length,
    today: today.length,
    past: past.length,
    next,
  };
}

export function formatDeadlineCalendarDate(iso: string) {
  return formatHolidayDate(iso);
}

export function deadlineCalendarCacheKey(year: number) {
  return `workflow:deadline-calendar:${year}`;
}

export function enrichCalendarDeadline(
  record: CalendarDeadlineRecord,
): DeadlineCalendarItem {
  const category = isDeadlineCalendarCategory(record.category)
    ? record.category
    : "custom";
  const daysUntil = daysUntilDate(record.date);
  const month = Number(record.date.slice(5, 7)) || 1;

  return {
    id: record.id,
    category,
    categoryLabel: DEADLINE_CALENDAR_CATEGORY_LABELS[category],
    name: record.name,
    date: record.date,
    day: holidayWeekday(record.date),
    status: holidayStatus(daysUntil),
    when: holidayWhenLabel(daysUntil),
    daysUntil,
    month,
    monthLabel: MONTH_LABELS[month - 1] ?? "January",
    custom: true,
  };
}

export function mergeDeadlineCalendarItems(
  year: number,
  customRecords: CalendarDeadlineRecord[],
): DeadlineCalendarItem[] {
  return [...getDeadlineCalendarItems(year), ...customRecords.map(enrichCalendarDeadline)].sort(
    (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
  );
}
