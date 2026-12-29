/** Shared pending-navigation path so Sidebar + content can react on click. */

type Listener = () => void;

let pendingPath: string | null = null;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) listener();
}

export function getPendingNavigationPath() {
  return pendingPath;
}

export function setPendingNavigationPath(path: string | null) {
  if (pendingPath === path) return;
  pendingPath = path;
  notify();
}

export function clearPendingNavigationPath() {
  setPendingNavigationPath(null);
}

export function subscribePendingNavigation(onStoreChange: Listener) {
  listeners.add(onStoreChange);
  return () => {
    listeners.delete(onStoreChange);
  };
}

/** Normalize href to pathname + search for comparisons. */
export function normalizeNavPath(href: string) {
  try {
    const url = new URL(href, "http://local");
    return `${url.pathname}${url.search}`;
  } catch {
    const [path, query] = href.split("?");
    return query ? `${path}?${query}` : (path ?? href);
  }
}
