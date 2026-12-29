import { normalizeNavPath, setPendingNavigationPath } from "@/lib/navigation-pending";

/** Fire when programmatic navigation starts (e.g. router.push). */
export function notifyNavigationStart(targetPath?: string) {
  if (typeof window === "undefined") return;
  if (targetPath) {
    setPendingNavigationPath(normalizeNavPath(targetPath));
  }
  window.dispatchEvent(
    new CustomEvent("navigation-start", { detail: { path: targetPath } })
  );
}
