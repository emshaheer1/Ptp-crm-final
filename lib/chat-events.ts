export function notifyChatUnreadUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("chat-unread-updated"));
}
