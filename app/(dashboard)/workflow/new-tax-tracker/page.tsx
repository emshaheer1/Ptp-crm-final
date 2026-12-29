import { TaxTrackerWorkspace } from "@/components/workflow/TaxTrackerWorkspace";
import { TaxTrackerKind } from "@prisma/client";

export default function NewTaxTrackerPage() {
  return (
    <TaxTrackerWorkspace
      kind={TaxTrackerKind.NEW}
      title="New Tax Tracker"
      customModule="new-tax-tracker"
    />
  );
}
