import { redirect } from "next/navigation";
import { ClientCategory } from "@prisma/client";
import { BookkeepingWorkspace } from "@/components/clients/BookkeepingWorkspace";
import { BackLink } from "@/components/ui/back-link";
import { loadClientForServicePage } from "@/lib/client-service-page";

type Params = { params: Promise<{ clientId: string }> };

export default async function ClientBookkeepingPage({ params }: Params) {
  const { clientId } = await params;
  const client = await loadClientForServicePage(clientId, "bookkeeping");

  if (client.category === ClientCategory.DIZA) {
    redirect("/clients/diza/bookkeeping");
  }

  return (
    <div>
      <BackLink href={`/clients/${clientId}`}>Back to {client.name}</BackLink>
      <BookkeepingWorkspace key={clientId} clientId={clientId} clientName={client.name} />
    </div>
  );
}
