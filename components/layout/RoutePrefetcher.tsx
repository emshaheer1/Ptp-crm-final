"use client";

/**
 * Previously prefetched every main route once bootstrap warmed, which competed
 * with the current page's API calls. Navigation now loads only the active page.
 */
export function RoutePrefetcher() {
  return null;
}
