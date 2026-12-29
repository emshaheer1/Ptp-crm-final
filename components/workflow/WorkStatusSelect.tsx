"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusCell } from "@/components/ui/status-cell";
import {
  DEADLINE_WORK_STATUSES,
  type DeadlineWorkStatusLabel,
} from "@/lib/deadline-work-shared";
import { cn } from "@/lib/utils";

type WorkStatusSelectProps = {
  value: DeadlineWorkStatusLabel;
  onChange: (value: DeadlineWorkStatusLabel) => void;
  className?: string;
  triggerClassName?: string;
};

export function WorkStatusSelect({
  value,
  onChange,
  className,
  triggerClassName,
}: WorkStatusSelectProps) {
  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next as DeadlineWorkStatusLabel)}
    >
      <SelectTrigger
        className={cn("h-8 w-[128px]", triggerClassName)}
        aria-label="Work status"
        onClick={(event) => event.stopPropagation()}
      >
        <SelectValue>
          <StatusCell value={value} />
        </SelectValue>
      </SelectTrigger>
      <SelectContent className={className} onClick={(event) => event.stopPropagation()}>
        {DEADLINE_WORK_STATUSES.map((status) => (
          <SelectItem key={status} value={status}>
            <StatusCell value={status} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
