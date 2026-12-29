/** Notify sidebar (and other listeners) to refresh the activity log unread count. */
export function notifyActivityLogUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("activity-log-updated"));
  }
}
