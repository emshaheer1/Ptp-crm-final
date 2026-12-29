import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { displayStaffName } from "@/lib/pto-sheet";

type PtoStaffNameSelectProps = {
  value: string;
  onChange: (blockId: string) => void;
  staff: { id: string; staffName: string; displayName?: string }[];
  id?: string;
};

export function PtoStaffNameSelect({
  value,
  onChange,
  staff,
  id = "pto-staff",
}: PtoStaffNameSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-[200px]">
        <SelectValue placeholder="Select staff" />
      </SelectTrigger>
      <SelectContent>
        {staff.map((person) => (
          <SelectItem key={person.id} value={person.id}>
            {person.displayName ?? displayStaffName(person.staffName)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
