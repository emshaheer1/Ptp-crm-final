import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WORKFLOW_YEARS, type WorkflowYear } from "@/lib/workflow-years";
import { cn } from "@/lib/utils";

type WorkflowYearSelectProps<T extends number> = {
  value: T;
  onChange: (year: T) => void;
  years?: readonly number[];
  id?: string;
  className?: string;
};

export function WorkflowYearSelect<T extends number = WorkflowYear>({
  value,
  onChange,
  years = WORKFLOW_YEARS,
  id = "workflow-year",
  className,
}: WorkflowYearSelectProps<T>) {
  return (
    <Select
      value={String(value)}
      onValueChange={(v) => onChange(Number(v) as T)}
    >
      <SelectTrigger id={id} className={cn("w-[100px]", className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {years.map((year) => (
          <SelectItem key={year} value={String(year)}>
            {year}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}