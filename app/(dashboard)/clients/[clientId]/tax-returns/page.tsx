import { TaxTrackerWorkspace } from "@/components/workflow/TaxTrackerWorkspace";
import { BackLink } from "@/components/ui/back-link";
import { loadClientForServicePage } from "@/lib/client-service-page";
import { dizaBrandFromCompany } from "@/lib/diza-brand";
import { TaxTrackerKind } from "@prisma/client";

type Params = { params: Promise<{ clientId: string }> };

export default async function TaxReturnsPage({ params }: Params) {
  const { clientId } = await params;
  const client = await loadClientForServicePage(clientId, "tax-returns");

  return (
    <div>
      <BackLink href={`/clients/${clientId}`}>Back to {client.name}</BackLink>
      <TaxTrackerWorkspace
        key={clientId}
        kind={TaxTrackerKind.NEW}
        title="Tax Returns"
        customModule="new-tax-tracker"
        clientId={clientId}
        clientName={client.name}
        sharedAcrossDiza={client.category === "DIZA"}
        dizaBrand={client.category === "DIZA" ? dizaBrandFromCompany(client.companyName) : undefined}
      />
    </div>
  );
}
