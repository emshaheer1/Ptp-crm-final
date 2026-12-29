/** Bump when client list data is replaced outside the app (imports, SQL copies). */
export const CLIENTS_PAGE_CACHE_VERSION = "v6";

export function clientsPageCacheKey(category?: string) {
  return `clients:${CLIENTS_PAGE_CACHE_VERSION}:${category ?? "ALL"}:`;
}
