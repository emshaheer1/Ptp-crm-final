const cache = new Map<string, { data: unknown; updatedAt: number }>();
const listeners = new Set<() => void>();

const STORAGE_KEY = "crm-page-cache-v1";

/** Keep entries available for fast back/forward navigation. */
export const PAGE_CACHE_TTL_MS = 30 * 60_000;
/** Revalidate in background after this age, but still show cached data instantly. */
export const PAGE_CACHE_FRESH_MS = 120_000;

function notifyPageCacheListeners() {
  for (const listener of listeners) listener();
}

function persistToSession() {
  if (typeof window === "undefined") return;
  try {
    const entries: Record<string, { data: unknown; updatedAt: number }> = {};
    for (const [key, value] of cache.entries()) {
      entries[key] = value;
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Quota exceeded — in-memory cache still works.
  }
}

function hydrateFromSession() {
  if (typeof window === "undefined") return;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const entries = JSON.parse(raw) as Record<string, { data: unknown; updatedAt: number }>;
    const now = Date.now();
    for (const [key, value] of Object.entries(entries)) {
      if (!value || typeof value.updatedAt !== "number") continue;
      if (now - value.updatedAt > PAGE_CACHE_TTL_MS) continue;
      cache.set(key, value);
    }
  } catch {
    sessionStorage.removeItem(STORAGE_KEY);
  }
}

if (typeof window !== "undefined") {
  hydrateFromSession();
}

/** Subscribe to cache writes/invalidations (for useSyncExternalStore). */
export function subscribePageCache(onStoreChange: () => void) {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

export function readPageCache<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() - entry.updatedAt > PAGE_CACHE_TTL_MS) {
    cache.delete(key);
    return undefined;
  }
  return entry.data as T;
}

export function getPageCacheAge(key: string): number | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  return Date.now() - entry.updatedAt;
}

export function isPageCacheFresh(key: string) {
  const age = getPageCacheAge(key);
  return age !== undefined && age < PAGE_CACHE_FRESH_MS;
}

export function writePageCache(key: string, data: unknown, options?: { fresh?: boolean }) {
  const updatedAt =
    options?.fresh === false ? Date.now() - PAGE_CACHE_FRESH_MS - 1 : Date.now();
  cache.set(key, { data, updatedAt });
  persistToSession();
  // Defer so callers inside setState updaters never notify during render.
  queueMicrotask(() => notifyPageCacheListeners());
}

export function invalidateDeadlinePageCache() {
  invalidatePageCache("workflow:deadlines:");
}

export function invalidatePageCache(prefix?: string) {
  if (!prefix) {
    cache.clear();
  } else {
    for (const key of [...cache.keys()]) {
      if (key.startsWith(prefix)) cache.delete(key);
    }
  }
  persistToSession();
  queueMicrotask(() => notifyPageCacheListeners());
}
