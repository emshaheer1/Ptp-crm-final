import { formatStatusLabel, tableStatusClassName } from "@/lib/table-status";
import { cn } from "@/lib/utils";

type StatusCellProps = {
  value: string | null | undefined;
  className?: string;
};

export function StatusCell({ value, className }: StatusCellProps) {
  if (value === null || value === undefined || value.trim() === "") {
    return <span className="text-muted-foreground">—</span>;
  }

  const trimmed = value.trim();
  const label = formatStatusLabel(trimmed);

  return (
    <span className={cn(tableStatusClassName(trimmed), className)} title={label}>
      {label}
    </span>
  );
}
