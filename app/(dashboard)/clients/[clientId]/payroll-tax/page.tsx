import { PayrollTaxManager } from "@/components/clients/PayrollTaxManager";
import { BackLink } from "@/components/ui/back-link";
import { loadClientForServicePage } from "@/lib/client-service-page";
import { dizaBrandFromCompany } from "@/lib/diza-brand";

type Params = { params: Promise<{ clientId: string }> };

export default async function PayrollTaxPage({ params }: Params) {
  const { clientId } = await params;
  const client = await loadClientForServicePage(clientId, "payroll-tax");

  return (
    <div>
      <BackLink href={`/clients/${clientId}`}>Back to {client.name}</BackLink>
      <PayrollTaxManager
        key={clientId}
        clientId={clientId}
        clientName={client.name}
        sharedAcrossDiza={client.category === "DIZA"}
        dizaBrand={client.category === "DIZA" ? dizaBrandFromCompany(client.companyName) : undefined}
      />
    </div>
  );
}
