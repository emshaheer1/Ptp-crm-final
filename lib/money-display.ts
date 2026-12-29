import { cn } from "@/lib/utils";

export type MoneyTone =
  | "success"
  | "navy"
  | "info"
  | "warning"
  | "danger"
  | "neutral"
  // Legacy aliases kept so existing call sites keep compiling
  | "emerald"
  | "teal"
  | "amber"
  | "orange"
  | "rose"
  | "slate"
  | "violet"
  | "indigo";

const MONEY_TONE_STYLES: Record<MoneyTone, string> = {
  success: "text-success",
  emerald: "text-success",
  navy: "text-primary",
  info: "text-primary",
  teal: "text-primary",
  warning: "text-warning",
  amber: "text-warning",
  orange: "text-warning",
  danger: "text-destructive",
  rose: "text-destructive",
  neutral: "text-muted-foreground",
  slate: "text-muted-foreground",
  violet: "text-violet-600",
  indigo: "text-indigo-600",
};

const MONEY_FIELD_KEYS = new Set([
  "amount",
  "invoiceAmount",
  "invoiceAmountPta",
  "amountPaidByPta",
  "ilWithholding",
  "federal941944943",
  "st1",
  "villageTax",
  "foodBeverageTax",
  "restaurantTax",
  "softDrinkTax",
]);

export function isMoneyField(key: string, label?: string) {
  if (MONEY_FIELD_KEYS.has(key)) return true;
  const normalized = (label ?? key).toLowerCase();
  return (
    normalized.includes("amount") ||
    normalized.includes("withholding") ||
    normalized.includes("price") ||
    normalized.includes("($)")
  );
}

export function moneyToneForField(key: string): MoneyTone {
  switch (key) {
    case "amount":
    case "amountPaidByPta":
      return "success";
    case "invoiceAmount":
    case "invoiceAmountPta":
      return "navy";
    case "ilWithholding":
    case "st1":
      return "info";
    case "villageTax":
      return "violet";
    case "federal941944943":
      return "indigo";
    case "foodBeverageTax":
    case "restaurantTax":
      return "warning";
    case "softDrinkTax":
      return "danger";
    default:
      return "success";
  }
}

export function formatMoneyValue(
  value: string | number | null | undefined,
  opts?: { currency?: boolean; empty?: string }
) {
  const empty = opts?.empty ?? "—";
  const withCurrency = opts?.currency !== false;
  if (value === null || value === undefined || value === "") return empty;

  if (typeof value === "number") {
    if (Number.isNaN(value)) return empty;
    const formatted = value.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return withCurrency ? `$${formatted}` : formatted;
  }

  const trimmed = String(value).trim();
  if (!trimmed) return empty;

  // Keep free-text amounts (e.g. "pending", "$1,200") readable.
  const numeric = Number(trimmed.replace(/[$,\s]/g, ""));
  if (!Number.isNaN(numeric) && /^-?[\d,.]+$/.test(trimmed.replace(/[$\s]/g, ""))) {
    const formatted = numeric.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return withCurrency ? `$${formatted}` : formatted;
  }

  return trimmed.startsWith("$") ? trimmed : trimmed;
}

export function moneyCellClassName(tone: MoneyTone = "success", className?: string) {
  return cn(
    "allow-select whitespace-nowrap font-semibold tabular-nums tracking-tight",
    MONEY_TONE_STYLES[tone],
    className
  );
}
