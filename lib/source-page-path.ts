const CLIENT_LIST_SLUGS = new Set([
  "new",
  "business",
  "individual",
  "diza",
  "records",
  "bookkeeping",
  "sales-tax",
]);

const SKIP_SOURCE_PATHS = new Set([
  "/login",
  "/activity-log",
  "/notifications",
  "/task-notifications",
  "/chat",
]);

export function isClientListSlug(segment: string) {
  return CLIENT_LIST_SLUGS.has(segment);
}

export function pathnameFromReferer(referer: string | null | undefined): string | null {
  if (!referer) return null;
  try {
    const url = new URL(referer);
    const path = url.pathname;
    if (!path.startsWith("/") || path.startsWith("/api")) return null;
    if (SKIP_SOURCE_PATHS.has(path)) return null;
    return path;
  } catch {
    return null;
  }
}

/** Keep the current module, but always open the client this action belongs to. */
export function bindPathToClient(path: string, clientId?: string | null): string {
  if (!path) return path;
  if (!clientId) return path;

  const clientPage = path.match(/^\/clients\/([^/]+)(?:\/([^/]+))?$/);
  if (clientPage && !isClientListSlug(clientPage[1])) {
    const rest = clientPage[2] ? `/${clientPage[2]}` : "";
    return `/clients/${clientId}${rest}`;
  }

  if (path === "/clients/diza/bookkeeping") {
    return `/clients/${clientId}/bookkeeping`;
  }
  if (path === "/clients/bookkeeping") {
    return `/clients/${clientId}/bookkeeping`;
  }
  if (path === "/clients/sales-tax") {
    return `/clients/${clientId}/sales-tax`;
  }
  if (
    path === "/clients" ||
    path === "/clients/new" ||
    path === "/clients/business" ||
    path === "/clients/individual" ||
    path === "/clients/diza" ||
    path === "/clients/records"
  ) {
    return `/clients/${clientId}`;
  }

  return path;
}

export function resolveSourcePagePath(options: {
  sourcePath?: string | null;
  fallback?: string | null;
  clientId?: string | null;
}): string | null {
  const source = options.sourcePath || options.fallback || null;
  if (!source) {
    return options.clientId ? `/clients/${options.clientId}` : null;
  }
  return bindPathToClient(source, options.clientId);
}
