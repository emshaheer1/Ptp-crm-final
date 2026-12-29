"use client";

import { useLayoutEffect } from "react";
import { ensureAppCacheWarm } from "@/lib/warm-app-cache";

/** Clear stale cache version markers only — does not fetch all page APIs. */
export function BootstrapHydrator() {
  useLayoutEffect(() => {
    ensureAppCacheWarm();
  }, []);

  return null;
}
