import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LockedClientNameField({ name }: { name: string }) {
  return (
    <div className="space-y-2 sm:col-span-2">
      <Label htmlFor="locked-client-name">Client Name</Label>
      <Input
        id="locked-client-name"
        value={name}
        readOnly
        className="bg-slate-50"
      />
    </div>
  );
}
