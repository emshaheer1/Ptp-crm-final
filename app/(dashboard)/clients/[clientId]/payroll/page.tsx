import { PayrollManager } from "@/components/clients/PayrollManager";
import { BackLink } from "@/components/ui/back-link";
import { loadClientForServicePage } from "@/lib/client-service-page";
import { dizaBrandFromCompany } from "@/lib/diza-brand";

type Params = { params: Promise<{ clientId: string }> };

export default async function PayrollPage({ params }: Params) {
  const { clientId } = await params;
  const client = await loadClientForServicePage(clientId, "payroll");

  return (
    <div>
      <BackLink href={`/clients/${clientId}`}>Back to {client.name}</BackLink>
      <PayrollManager
        key={clientId}
        clientId={clientId}
        clientName={client.name}
        sharedAcrossDiza={client.category === "DIZA"}
        dizaBrand={client.category === "DIZA" ? dizaBrandFromCompany(client.companyName) : undefined}
      />
    </div>
  );
}
