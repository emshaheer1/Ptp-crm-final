/** Notify sidebar (and other listeners) to refresh the PTO request pending count. */
export function notifyPtoRequestsUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("pto-requests-updated"));
  }
}
