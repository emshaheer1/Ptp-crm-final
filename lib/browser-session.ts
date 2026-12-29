export const BROWSER_SESSION_COOKIE = "crm-browser-session";
const BROWSER_SESSION_STORAGE_KEY = "crm-browser-session";

/** Mark this browser tab/session as authenticated (survives refresh, not a new browser open). */
function sessionCookieFlags() {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  return `path=/; SameSite=Lax${secure}`;
}

export function markBrowserSessionAuthenticated() {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(BROWSER_SESSION_STORAGE_KEY, "1");
  document.cookie = `${BROWSER_SESSION_COOKIE}=1; ${sessionCookieFlags()}`;
}

export function hasBrowserSession() {
  if (typeof window === "undefined") return false;
  return sessionStorage.getItem(BROWSER_SESSION_STORAGE_KEY) === "1";
}

export function clearBrowserSession() {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(BROWSER_SESSION_STORAGE_KEY);
  document.cookie = `${BROWSER_SESSION_COOKIE}=; ${sessionCookieFlags()}; max-age=0`;
}

/** Server/middleware check for an active browser session (set on login). */
export function hasBrowserSessionCookie(cookieValue: string | undefined) {
  return cookieValue === "1";
}
