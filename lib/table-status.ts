const TEXT_BASE =
  "inline-flex items-center rounded-full px-1.5 py-0.5 text-[12.5px] font-medium leading-none whitespace-nowrap";

export const TABLE_STATUS_STYLES = {
  success: `${TEXT_BASE} bg-[#dcfce7] text-[#166534]`,
  danger: `${TEXT_BASE} bg-[#ffe4e6] text-[#be123c]`,
  warning: `${TEXT_BASE} bg-[#fef9c3] text-[#854d0e]`,
  info: `${TEXT_BASE} bg-[#e7f3ec] text-[#1b5c40]`,
  neutral: `${TEXT_BASE} bg-[#f5f5f5] text-[#525252]`,
} as const;

const FALLBACK_STYLES = [
  `${TEXT_BASE} bg-[#ede9fe] text-[#6d28d9]`,
  `${TEXT_BASE} bg-[#e0e7ff] text-[#4338ca]`,
  TABLE_STATUS_STYLES.info,
  TABLE_STATUS_STYLES.warning,
  TABLE_STATUS_STYLES.neutral,
  TABLE_STATUS_STYLES.success,
];

const STATUS_FIELD_KEYS = new Set([
  "status",
  "billingStatus",
  "invoiceStatus",
  "efileStatus",
  "tr2025Status",
  "filingStatus",
  "accountStatus",
  "readyForReview",
  "returnCompleted",
  "efilled",
  "paymentReceived",
  "extension",
]);

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function includesAny(normalized: string, terms: string[]) {
  return terms.some(
    (term) =>
      normalized === term ||
      normalized.startsWith(`${term} `) ||
      normalized.endsWith(` ${term}`) ||
      normalized.includes(` ${term} `),
  );
}

function hashStyle(value: string) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash + value.charCodeAt(i) * (i + 1)) % FALLBACK_STYLES.length;
  }
  return FALLBACK_STYLES[hash] ?? TABLE_STATUS_STYLES.neutral;
}

export function isStatusField(key: string, label?: string) {
  if (STATUS_FIELD_KEYS.has(key)) return true;
  const normalizedLabel = (label ?? "").toLowerCase();
  return normalizedLabel.includes("status") || normalizedLabel === "extension";
}

export function formatStatusLabel(value: string) {
  if (value.includes("_") && !value.includes(" ")) {
    return value.replace(/_/g, " ");
  }
  return value;
}

export function tableStatusClassName(value: string | null | undefined) {
  if (!value?.trim()) return "";

  const normalized = normalize(value);

  if (
    includesAny(normalized, [
      "inactive",
      "dissolved",
      "involuntary dissolution",
      "not invoiced",
      "not started",
      "overdue",
      "pending",
      "no",
    ])
  ) {
    return TABLE_STATUS_STYLES.danger;
  }

  if (
    includesAny(normalized, [
      "active",
      "today",
      "completed",
      "complete",
      "filed",
      "filled",
      "invoiced",
      "invoice ready",
      "paid",
      "filed and paid",
      "filed & paid",
      "efiled",
      "e filed",
      "e-filed",
      "return completed",
      "yes",
    ])
  ) {
    return TABLE_STATUS_STYLES.success;
  }

  if (
    includesAny(normalized, [
      "billing req",
      "ready for review",
      "due soon",
      "ngs",
      "in progress",
      "prospect",
    ])
  ) {
    return TABLE_STATUS_STYLES.warning;
  }

  if (
    includesAny(normalized, [
      "added",
      "upcoming",
      "new company",
    ])
  ) {
    return TABLE_STATUS_STYLES.info;
  }

  if (
    includesAny(normalized, [
      "billing not req",
      "not registered",
      "old accountant",
      "by paper",
      "need to check",
      "past",
      "passed",
    ])
  ) {
    return TABLE_STATUS_STYLES.neutral;
  }

  return hashStyle(normalized);
}
