export const CHAT_ONLINE_WINDOW_MS = 60_000;
export const CHAT_PRESENCE_INTERVAL_MS = 45_000;
/** Fallback poll if EventSource is unavailable — never stacked with SSE */
export const CHAT_MESSAGE_POLL_MS = 12_000;
/** Conversation list refresh */
export const CHAT_LIST_POLL_MS = 25_000;
/** Sidebar unread badge */
export const CHAT_UNREAD_POLL_MS = 45_000;
/** Other sidebar badge polls (notifications, PTO, activity) */
export const SHELL_BADGE_POLL_MS = 45_000;
export const CHAT_MESSAGE_PAGE_SIZE = 50;
export const CHAT_CONVERSATIONS_CACHE_KEY = "chat:conversations";
export const CHAT_USERS_CACHE_KEY = "chat:users";
/** @deprecated */
export const CHAT_POLL_INTERVAL_MS = CHAT_MESSAGE_POLL_MS;

export function isUserOnline(lastSeenAt: Date | string | null | undefined, now = Date.now()) {
  if (!lastSeenAt) return false;
  const seen = typeof lastSeenAt === "string" ? new Date(lastSeenAt).getTime() : lastSeenAt.getTime();
  if (Number.isNaN(seen)) return false;
  return now - seen <= CHAT_ONLINE_WINDOW_MS;
}

export function directConversationKey(userIdA: string, userIdB: string) {
  return [userIdA, userIdB].sort().join(":");
}

export function chatUnreadCacheKey(userId: string) {
  return `chat:unread:${userId}`;
}

const GROUP_SENDER_NAME_COLORS = [
  "text-rose-600",
  "text-orange-600",
  "text-amber-600",
  "text-emerald-600",
  "text-teal-600",
  "text-sky-600",
  "text-indigo-600",
  "text-violet-600",
  "text-fuchsia-600",
  "text-pink-600",
  "text-cyan-700",
  "text-lime-700",
] as const;

/** Stable per-person color for group-chat display names. */
export function groupSenderNameClass(userId: string) {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  }
  return GROUP_SENDER_NAME_COLORS[hash % GROUP_SENDER_NAME_COLORS.length];
}

/** Single gray = sent, double blue = read by peer(s). */
export type ReceiptStatus = "pending" | "sent" | "read";

export function receiptStatusForMessage(opts: {
  mine: boolean;
  pending?: boolean;
  createdAt: string | Date;
  peerReadAts: Array<string | Date | null | undefined>;
}): ReceiptStatus {
  if (!opts.mine) return "sent";
  if (opts.pending) return "pending";
  const created =
    typeof opts.createdAt === "string"
      ? new Date(opts.createdAt).getTime()
      : opts.createdAt.getTime();
  if (Number.isNaN(created)) return "sent";
  if (opts.peerReadAts.length === 0) return "sent";
  const allRead = opts.peerReadAts.every((value) => {
    if (!value) return false;
    const t = typeof value === "string" ? new Date(value).getTime() : value.getTime();
    return !Number.isNaN(t) && t >= created;
  });
  return allRead ? "read" : "sent";
}
