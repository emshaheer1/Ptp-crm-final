"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useEffect } from "react";
import { AddClientForm } from "@/components/clients/AddClientForm";
import { BackLink } from "@/components/ui/back-link";
import { PageHeader } from "@/components/ui/page-header";
import { canEditClientData } from "@/lib/permissions";

export function AddNewClientPage() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const canEdit = !!session?.user?.role && canEditClientData(session.user.role);

  useEffect(() => {
    if (status === "authenticated" && !canEdit) {
      router.replace("/clients");
    }
  }, [canEdit, router, status]);

  function goToClients() {
    router.push("/clients");
    router.refresh();
  }

  function goToClient(clientId: string) {
    router.push(`/clients/${clientId}`);
    router.refresh();
  }

  if (status === "authenticated" && !canEdit) return null;

  return (
    <div className="space-y-6">
      <BackLink href="/clients">Back to All Clients</BackLink>
      <PageHeader
        title="Add New Client"
        description="Create an individual or business client, then choose the services that should appear on their profile"
      />
      <AddClientForm onSuccess={goToClient} onCancel={goToClients} />
    </div>
  );
}
