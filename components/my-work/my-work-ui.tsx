import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function MyWorkFilterBar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-2.5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
      {children}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  tone = "solid",
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
  className?: string;
  tone?: "solid" | "subtle";
}) {
  return (
    <div
      className={cn(
        "inline-flex max-w-full flex-wrap rounded-lg border border-border bg-canvas-soft p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
              tone === "solid" &&
                (active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-body hover:bg-card hover:text-ink"),
              tone === "subtle" &&
                (active
                  ? "bg-card text-primary shadow-sm"
                  : "text-body hover:bg-card hover:text-ink"),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function MyWorkEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-primary">
        <Icon className="h-4 w-4" />
      </span>
      <p className="text-[13px] font-medium text-ink">{title}</p>
      <p className="mt-1 max-w-sm text-[11.5px] leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function MyWorkFlash({
  message,
  error,
}: {
  message?: string;
  error?: string;
}) {
  if (!message && !error) return null;
  return (
    <p
      className={cn(
        "rounded-md px-3 py-1.5 text-[11.5px] font-medium",
        error ? "bg-destructive/10 text-destructive" : "bg-success/10 text-success",
      )}
    >
      {error || message}
    </p>
  );
}

export function MyWorkLoadingList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="panel-card divide-y divide-border overflow-hidden">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-start gap-2.5 px-3.5 py-2.5">
          <div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded-full bg-secondary" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3.5 w-2/5 max-w-56 animate-pulse rounded bg-secondary" />
            <div className="h-3 w-3/5 max-w-80 animate-pulse rounded bg-canvas-soft" />
          </div>
        </div>
      ))}
    </div>
  );
}
