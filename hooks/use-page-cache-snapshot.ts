"use client";

import { useSyncExternalStore } from "react";
import { readPageCache, subscribePageCache } from "@/lib/page-cache";

/**
 * Read page-cache on the client first paint without hydration mismatch.
 * Server snapshot is always undefined.
 */
export function usePageCacheSnapshot<T>(key: string): T | undefined {
  return useSyncExternalStore(
    subscribePageCache,
    () => readPageCache<T>(key),
    () => undefined
  );
}
