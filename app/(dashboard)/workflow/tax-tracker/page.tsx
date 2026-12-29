import { TaxTrackerWorkspace } from "@/components/workflow/TaxTrackerWorkspace";
import { TaxTrackerKind } from "@prisma/client";

export default function OldTaxTrackerPage() {
  return (
    <TaxTrackerWorkspace
      kind={TaxTrackerKind.OLD}
      title="Old Tax Tracker"
      customModule="tax-tracker"
    />
  );
}
