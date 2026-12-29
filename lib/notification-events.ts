import { writePageCache } from "@/lib/page-cache";

export const NOTIFICATIONS_UPDATED_EVENT = "notifications-updated";
export const NOTIFICATIONS_LIST_CACHE_KEY = "notifications:list:v3";

export function notifyNotificationsUpdated() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
}

type PageNotificationCacheItem = {
  id: string;
  type?: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string | Date;
};

/** Shared cache for the Notifications page and the dashboard Notifications card. */
export function writeNotificationsListCache(items: PageNotificationCacheItem[]) {
  if (typeof window === "undefined") return;
  writePageCache(NOTIFICATIONS_LIST_CACHE_KEY, items, { fresh: items.length > 0 });
}
