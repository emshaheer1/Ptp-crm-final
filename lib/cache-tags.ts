/** Cache tags for Next.js `revalidateTag`. */
export const CACHE_TAGS = {
  clients: "clients-list",
  taskFormOptions: "task-form-options",
  activityLog: "activity-log",
} as const;

export function clientsListTag(category?: string) {
  return `${CACHE_TAGS.clients}-${category ?? "all"}`;
}
