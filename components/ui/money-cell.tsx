import {
  formatMoneyValue,
  moneyCellClassName,
  type MoneyTone,
} from "@/lib/money-display";
import { cn } from "@/lib/utils";

type MoneyCellProps = {
  value: string | number | null | undefined;
  tone?: MoneyTone;
  /** When true, omit the $ prefix (value already includes currency formatting). */
  raw?: boolean;
  className?: string;
};

export function MoneyCell({
  value,
  tone = "emerald",
  raw = false,
  className,
}: MoneyCellProps) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-muted-foreground">—</span>;
  }

  const display = raw
    ? String(value)
    : formatMoneyValue(value);

  if (display === "—") {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <span className={cn(moneyCellClassName(tone), className)} title={display}>
      {display}
    </span>
  );
}
