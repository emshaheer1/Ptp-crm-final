import {
  invalidatePageCache,
  isPageCacheFresh,
  writePageCache,
} from "@/lib/page-cache";

export const APP_CACHE_MARKER_KEY = "app:bootstrap:warm";
const BOOTSTRAP_STORAGE_KEY = "crm-bootstrap-snapshot";
/** Bump when seeded/API data shape changes so stale sessionStorage is discarded. */
const BOOTSTRAP_VERSION = "15";
const BOOTSTRAP_VERSION_KEY = "crm-bootstrap-version";

function clearBootstrapStorage() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(BOOTSTRAP_STORAGE_KEY);
  sessionStorage.removeItem(BOOTSTRAP_VERSION_KEY);
}

export function isAppCacheWarm() {
  return isPageCacheFresh(APP_CACHE_MARKER_KEY);
}

export function clearAppCache() {
  invalidatePageCache();
  clearBootstrapStorage();
}

/**
 * Full-app bootstrap warm is intentionally disabled.
 * Pages fetch only their own APIs via useCachedFetch for faster navigation.
 * Kept as a no-op so callers (login, hydrator) do not break.
 */
export async function warmAppCache(): Promise<boolean> {
  return false;
}

/** Restore any previous per-page cache marker; does not hit the network. */
export function ensureAppCacheWarm() {
  if (typeof window === "undefined") return;

  const storedVersion = sessionStorage.getItem(BOOTSTRAP_VERSION_KEY);
  if (storedVersion !== BOOTSTRAP_VERSION) {
    invalidatePageCache();
    clearBootstrapStorage();
    sessionStorage.setItem(BOOTSTRAP_VERSION_KEY, BOOTSTRAP_VERSION);
  }
}

/** No background all-APIs warm — each page loads its own data on demand. */
export function warmAppCacheInBackground() {
  ensureAppCacheWarm();
}

/** Optional: mark cache warm after a single page has loaded (unused for full bootstrap). */
export function markAppCacheWarm() {
  writePageCache(APP_CACHE_MARKER_KEY, { warmedAt: Date.now() });
}

if (typeof window !== "undefined") {
  ensureAppCacheWarm();
}
