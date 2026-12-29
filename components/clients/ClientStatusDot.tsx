import { clientStatusLabel, clientStatusTone } from "@/lib/client-status";
import { cn } from "@/lib/utils";

type ClientStatusDotProps = {
  status: string;
  className?: string;
};

export function ClientStatusDot({ status, className }: ClientStatusDotProps) {
  const tone = clientStatusTone(status);
  const label = clientStatusLabel(status);

  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium", tone.text, className)}>
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", tone.dot)} />
      <span>{label}</span>
    </span>
  );
}
