"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";
import {
  clearPendingNavigationPath,
  normalizeNavPath,
  setPendingNavigationPath,
} from "@/lib/navigation-pending";

function isInternalNavigation(href: string) {
  if (!href || href.startsWith("#")) return false;
  try {
    const url = new URL(href, window.location.origin);
    return url.origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Tracks pending navigations for the top progress bar only.
 * Never replaces page content with a skeleton — previous UI stays visible
 * until the next route is ready (avoids long blank waits during compile/RSC).
 */
function NavigationLoaderInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
  const routeKeyRef = useRef(routeKey);
  const clearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const armClearTimer = () => {
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = window.setTimeout(() => {
        clearPendingNavigationPath();
        clearTimerRef.current = null;
      }, 15000);
    };

    const startNavigation = (rawPath: string) => {
      const path = normalizeNavPath(rawPath);
      const currentRoute = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ""}`;
      if (path === currentRoute) return;
      setPendingNavigationPath(path);
      armClearTimer();
    };

    const handleClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const anchor = (event.target as HTMLElement | null)?.closest("a");
      if (!anchor || anchor.target === "_blank") return;

      const href = anchor.getAttribute("href");
      if (!href || !isInternalNavigation(href)) return;

      startNavigation(href);
    };

    const handleNavigationStart = (event: Event) => {
      const detail = (event as CustomEvent<{ path?: string }>).detail;
      if (detail?.path) {
        startNavigation(detail.path);
        return;
      }
      setPendingNavigationPath(pathname);
      armClearTimer();
    };

    document.addEventListener("click", handleClick, true);
    window.addEventListener("navigation-start", handleNavigationStart);

    return () => {
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("navigation-start", handleNavigationStart);
      if (clearTimerRef.current) window.clearTimeout(clearTimerRef.current);
    };
  }, [pathname, searchParams]);

  useEffect(() => {
    if (routeKeyRef.current === routeKey) return;
    routeKeyRef.current = routeKey;
    clearPendingNavigationPath();
    if (clearTimerRef.current) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
  }, [routeKey]);

  return <>{children}</>;
}

export function NavigationLoader({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <NavigationLoaderInner>{children}</NavigationLoaderInner>
    </Suspense>
  );
}
