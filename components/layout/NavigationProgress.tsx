"use client";

import { usePendingNavigationPath } from "@/hooks/use-pending-navigation";

/** Thin top progress bar shown while a page transition is pending. */
export function NavigationProgress() {
  const pending = usePendingNavigationPath();
  if (!pending) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-40 h-[2.5px] overflow-hidden bg-primary/10"
    >
      <div className="nav-progress-bar h-full w-full" />
    </div>
  );
}
