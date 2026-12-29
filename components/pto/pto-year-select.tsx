import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PTO_YEARS, type PtoYear } from "@/lib/pto-sheet";

type PtoYearSelectProps = {
  value: PtoYear;
  onChange: (year: PtoYear) => void;
  id?: string;
};

export function PtoYearSelect({ value, onChange, id = "pto-year" }: PtoYearSelectProps) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v) as PtoYear)}>
      <SelectTrigger id={id} className="w-[100px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PTO_YEARS.map((year) => (
          <SelectItem key={year} value={String(year)}>
            {year}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
