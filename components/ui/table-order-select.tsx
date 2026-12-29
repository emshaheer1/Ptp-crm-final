"use client";

import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TableOrder } from "@/lib/table-order";
import { cn } from "@/lib/utils";

type TableOrderSelectProps = {
  value: TableOrder;
  onChange: (order: TableOrder) => void;
  id?: string;
  className?: string;
};

export function TableOrderSelect({
  value,
  onChange,
  id,
  className,
}: TableOrderSelectProps) {
  const generatedId = useId();

  return (
    <Select value={value} onValueChange={(next) => onChange(next as TableOrder)}>
      <SelectTrigger
        id={id ?? generatedId}
        className={cn("w-[140px]", className)}
        aria-label="Table order"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="recent">Most recent</SelectItem>
        <SelectItem value="datewise">Date wise</SelectItem>
      </SelectContent>
    </Select>
  );
}
