export type SearchableValue = string | number | boolean | null | undefined | Date;

export function toSearchText(value: SearchableValue): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

/** Returns true when the query matches any of the provided cell values. */
export function matchesTableSearch(
  query: string,
  values: SearchableValue[],
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = values.map(toSearchText).join(" ").toLowerCase();
  return haystack.includes(q);
}
