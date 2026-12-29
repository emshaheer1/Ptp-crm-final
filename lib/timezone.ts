/** Firm display timezone — Premium Tax Planners operates on Chicago time. */
export const APP_TIMEZONE = "America/Chicago";

export function zonedDateParts(date: Date = new Date(), timeZone = APP_TIMEZONE) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return {
    weekday: read("weekday"),
    year: Number(read("year")),
    month: Number(read("month")),
    day: Number(read("day")),
    hour: Number(read("hour")) % 24,
    minute: Number(read("minute")),
  };
}

export function isSameZonedDay(a: Date, b: Date, timeZone = APP_TIMEZONE) {
  const left = zonedDateParts(a, timeZone);
  const right = zonedDateParts(b, timeZone);
  return left.year === right.year && left.month === right.month && left.day === right.day;
}
