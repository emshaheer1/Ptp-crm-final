import { toDateInputValue } from "@/lib/date-input";

export type TableOrder = "datewise" | "recent";

/** Newest-first rank. Dates and timestamps become epoch ms. Plain numbers stay as-is. */
export function rowTime(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? null : time;
  }
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  const iso = toDateInputValue(trimmed);
  if (iso) {
    const time = Date.parse(`${iso}T00:00:00`);
    if (!Number.isNaN(time)) return time;
  }

  const parsed = Date.parse(trimmed);
  return Number.isNaN(parsed) ? null : parsed;
}

export function firstRowTime(...values: unknown[]): number | null {
  for (const value of values) {
    const time = rowTime(value);
    if (time != null) return time;
  }
  return null;
}

/**
 * Date wise keeps the current row order.
 * Most recent sorts by rank, newest first, with undated rows after dated ones.
 */
export function sortRowsByOrder<T>(
  rows: readonly T[],
  order: TableOrder,
  rank: (row: T) => number | null,
): T[] {
  if (order !== "recent") return rows as T[];

  return rows
    .map((row, index) => ({ row, index, rank: rank(row) }))
    .sort((a, b) => {
      if (a.rank == null && b.rank == null) return a.index - b.index;
      if (a.rank == null) return 1;
      if (b.rank == null) return -1;
      if (a.rank !== b.rank) return b.rank - a.rank;
      return a.index - b.index;
    })
    .map((item) => item.row);
}
