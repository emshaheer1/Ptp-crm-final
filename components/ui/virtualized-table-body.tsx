"use client";

import type { ReactNode } from "react";
import { TableBody } from "@/components/ui/table";

type VirtualizedTableBodyProps<T> = {
  items: T[];
  colSpan: number;
  renderRow: (item: T, index: number) => ReactNode;
  estimateSize?: number;
  overscan?: number;
  empty?: ReactNode;
};

/**
 * Renders every row. Swapping a window of rows while scrolling changed column
 * widths and fought the sticky header, which shook the whole table.
 */
export function VirtualizedTableBody<T>({
  items,
  renderRow,
  empty,
}: VirtualizedTableBodyProps<T>) {
  const rows = Array.isArray(items) ? items : [];

  if (rows.length === 0) {
    return <TableBody>{empty ?? null}</TableBody>;
  }

  return <TableBody>{rows.map((item, index) => renderRow(item, index))}</TableBody>;
}
