"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getPageCacheAge,
  isPageCacheFresh,
  readPageCache,
  subscribePageCache,
  writePageCache,
} from "@/lib/page-cache";

type UseCachedFetchOptions<T> = {
  cacheKey: string;
  url: string;
  enabled?: boolean;
  parse?: (data: unknown) => T;
};

/**
 * Stale-while-revalidate fetch:
 * - Shows cached data instantly when available
 * - Refreshes in the background if cache is stale
 * - Only blocks UI (loading=true) when there is no cache yet
 */
export function useCachedFetch<T>({
  cacheKey,
  url,
  enabled = true,
  parse,
}: UseCachedFetchOptions<T>) {
  const cached = useSyncExternalStore(
    subscribePageCache,
    () => (enabled ? readPageCache<T>(cacheKey) : undefined),
    () => undefined
  );

  const [liveData, setLiveData] = useState<T | undefined>(undefined);
  const [fetching, setFetching] = useState(enabled);
  const [error, setError] = useState("");
  const requestId = useRef(0);
  const parseRef = useRef(parse);
  parseRef.current = parse;

  useEffect(() => {
    setLiveData(undefined);
    setError("");
  }, [cacheKey]);

  const data = cached !== undefined ? cached : liveData;

  const load = useCallback(
    async (force = false) => {
      if (!enabled) return;

      if (!force) {
        const fromCache = readPageCache<T>(cacheKey);
        if (fromCache !== undefined) {
          setLiveData(fromCache);
          if (isPageCacheFresh(cacheKey)) {
            setFetching(false);
            return;
          }
        }
      }

      const id = ++requestId.current;
      setFetching(true);
      setError("");

      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20_000);

      try {
        const res = await fetch(url, {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        if (id !== requestId.current) return;

        if (res.ok) {
          const json = await res.json();
          const parsed = parseRef.current ? parseRef.current(json) : (json as T);
          writePageCache(cacheKey, parsed);
          setLiveData(parsed);
        } else if (res.status === 401 || res.status === 404) {
          setError("Session is out of date. Log out and log in again with your CRM username.");
        } else {
          setError(`Could not load data (${res.status}).`);
        }
      } catch (err) {
        if (id !== requestId.current) return;
        if (err instanceof DOMException && err.name === "AbortError") {
          setError("This page is taking too long. Refresh once, or log out and sign in again.");
        } else {
          setError("Could not load data. Check your connection and try again.");
        }
      } finally {
        window.clearTimeout(timer);
        if (id === requestId.current) setFetching(false);
      }
    },
    [cacheKey, url, enabled]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return {
    data,
    loading: enabled && data === undefined && fetching,
    error,
    fetching,
    refresh,
    cacheAge: getPageCacheAge(cacheKey),
  };
}
