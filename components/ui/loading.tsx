import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import {
  TableCell,
  TableRow,
} from "@/components/ui/table";

type LoadingSpinnerProps = {
  size?: "sm" | "md" | "lg";
  className?: string;
};

export function LoadingSpinner({
  size = "md",
  className,
}: LoadingSpinnerProps) {
  const sizes = {
    sm: { box: "h-5 w-5", inset: "inset-[2px]" },
    md: { box: "h-8 w-8", inset: "inset-[3px]" },
    lg: { box: "h-10 w-10", inset: "inset-[3px]" },
  }[size];

  return (
    <div
      className={cn("relative shrink-0", sizes.box, className)}
      role="status"
      aria-label="Loading"
    >
      <div className="absolute inset-0 rounded-full border-2 border-primary/15" />
      <div
        className="absolute inset-0 animate-spin rounded-full motion-reduce:animate-none"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg 290deg, var(--color-primary) 290deg 360deg)",
          animationDuration: "0.75s",
        }}
      />
      <div className={cn("absolute rounded-full bg-white", sizes.inset)} />
    </div>
  );
}

function LoadingDots() {
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="h-2 w-2 rounded-full animate-loading-bounce"
          style={{
            backgroundColor: "var(--color-primary)",
            animationDelay: `${i * 0.15}s`,
          }}
        />
      ))}
    </div>
  );
}

type LoadingOverlayProps = {
  message?: string;
  className?: string;
  minHeight?: string;
  showDots?: boolean;
};

export function LoadingOverlay({
  message = "Loading page",
  className,
  minHeight = "min-h-[280px]",
  showDots = true,
}: LoadingOverlayProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3",
        minHeight,
        className
      )}
    >
      <LoadingSpinner size="lg" />
      <div className="flex flex-col items-center gap-2">
        <p className="text-sm text-slate-500">{message}</p>
        {showDots && <LoadingDots />}
      </div>
    </div>
  );
}

/** Centered spinner for the dashboard main content area (not full screen). */
export function ContentAreaLoadingSpinner({
  message = "Loading page...",
}: {
  message?: string;
}) {
  return (
    <LoadingOverlay
      message={message}
      minHeight="min-h-[60vh]"
      className="w-full"
      showDots={false}
    />
  );
}

function ShimmerBlock({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={cn("shimmer rounded-md bg-slate-200/80", className)} style={style} />
  );
}

export function DashboardLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <ShimmerBlock className="h-[168px] w-full rounded-[20px]" />
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-lg border bg-white p-6 shadow-sm">
            <ShimmerBlock className="mb-4 h-4 w-24" />
            <ShimmerBlock className="h-9 w-16" />
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={`notif-chat-${i}`} className="rounded-lg border bg-white p-6 shadow-sm">
            <ShimmerBlock className="mb-4 h-5 w-36" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, j) => (
                <ShimmerBlock key={j} className="h-10 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={`tasks-deadlines-${i}`} className="rounded-lg border bg-white p-6 shadow-sm">
            <ShimmerBlock className="mb-4 h-5 w-36" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, j) => (
                <ShimmerBlock key={j} className="h-10 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <ShimmerBlock className="mb-4 h-5 w-32" />
        <div className="space-y-2">
          <ShimmerBlock className="h-9 w-full rounded-t-md bg-primary/20" />
          {Array.from({ length: 6 }).map((_, i) => (
            <ShimmerBlock key={i} className="h-11 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

type TablePageLoadingSkeletonProps = {
  title?: boolean;
  search?: boolean;
  rows?: number;
  columns?: number;
};

export function TablePageLoadingSkeleton({
  title = true,
  search = true,
  rows = 6,
  columns = 5,
}: TablePageLoadingSkeletonProps) {
  return (
    <div className="space-y-4 animate-fade-in">
      {title && (
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <ShimmerBlock className="h-7 w-52" />
            <ShimmerBlock className="h-4 w-80" />
          </div>
          <ShimmerBlock className="h-10 w-28" />
        </div>
      )}
      <div className="rounded-lg border bg-white p-6 shadow-sm">
        {search && <ShimmerBlock className="mb-4 h-10 max-w-md" />}
        <div className="space-y-2">
          <ShimmerBlock className="h-10 w-full rounded-t-md bg-primary/20" />
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex gap-3 py-1">
              {Array.from({ length: columns }).map((_, j) => (
                <ShimmerBlock key={j} className="h-9 flex-1" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function CalendarLoadingSkeleton() {
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <ShimmerBlock className="h-7 w-56" />
        <ShimmerBlock className="h-10 w-32" />
      </div>
      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <ShimmerBlock className="mb-4 h-10 max-w-sm" />
        <div className="space-y-2">
          <ShimmerBlock className="h-10 w-full bg-primary/20" />
          {Array.from({ length: 8 }).map((_, i) => (
            <ShimmerBlock key={i} className="h-11 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function TableLoadingRows({
  colSpan,
  rows = 5,
}: {
  colSpan: number;
  rows?: number;
}) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <TableRow key={i} className="border-b border-slate-100">
          <TableCell colSpan={colSpan} className="py-3">
            <ShimmerBlock
              className="h-9 w-full"
              style={{ animationDelay: `${i * 80}ms` }}
            />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

export function InlineTableLoader({ colSpan, message }: { colSpan: number; message?: string }) {
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="py-16">
        <LoadingOverlay message={message ?? "Loading records..."} minHeight="min-h-[160px]" />
      </TableCell>
    </TableRow>
  );
}

export function ClientsPageLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <ShimmerBlock className="h-8 w-56" />
          <ShimmerBlock className="h-4 w-80" />
        </div>
        <ShimmerBlock className="h-10 w-40" />
      </div>
      <ShimmerBlock className="h-10 max-w-md" />
      <TablePageLoadingSkeleton title={false} search={false} rows={8} columns={6} />
    </div>
  );
}

export function BookkeepingPageLoadingSkeleton() {
  return (
    <div className="space-y-8 animate-fade-in">
      <CalendarLoadingSkeleton />
      <div className="relative py-2">
        <div className="absolute inset-0 flex items-center" aria-hidden="true">
          <div className="w-full border-t-2 border-slate-200" />
        </div>
        <div className="relative flex justify-center">
          <ShimmerBlock className="h-4 w-40 bg-slate-50" />
        </div>
      </div>
      <TablePageLoadingSkeleton rows={6} columns={6} />
    </div>
  );
}

export function ClientModuleLoadingSkeleton() {
  return (
    <div className="space-y-4 animate-fade-in">
      <ShimmerBlock className="h-4 w-44" />
      <TablePageLoadingSkeleton rows={6} columns={6} />
    </div>
  );
}

export function NotificationsLoadingSkeleton() {
  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-1.5">
          <ShimmerBlock className="h-6 w-36" />
          <ShimmerBlock className="h-3 w-56" />
        </div>
        <div className="flex gap-2">
          <ShimmerBlock className="h-8 w-28" />
          <ShimmerBlock className="h-8 w-20" />
        </div>
      </div>
      <ShimmerBlock className="h-7 w-36 rounded-md" />
      <div className="overflow-hidden rounded-lg border border-border">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="flex gap-2.5 border-b border-border px-4 py-2 last:border-0"
          >
            <ShimmerBlock className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <ShimmerBlock className="h-3 w-2/5" />
              <ShimmerBlock className="h-2.5 w-4/5" />
              <ShimmerBlock className="h-2 w-28" />
            </div>
            <ShimmerBlock className="mt-1 h-2.5 w-10" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function TasksPageLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <ShimmerBlock className="h-8 w-48" />
          <ShimmerBlock className="h-4 w-64" />
        </div>
        <ShimmerBlock className="h-10 w-40" />
      </div>
      <TablePageLoadingSkeleton title={false} search={false} rows={8} columns={5} />
    </div>
  );
}

export function ActivityLogPageLoadingSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <ShimmerBlock className="h-8 w-40" />
          <ShimmerBlock className="h-4 w-96" />
        </div>
        <ShimmerBlock className="h-10 w-20" />
      </div>
      <TablePageLoadingSkeleton title={false} search={false} rows={10} columns={6} />
    </div>
  );
}
