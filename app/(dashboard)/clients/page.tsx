import { CategoryFilter } from "@/components/clients/CategoryFilter";
import { ClientListTable } from "@/components/clients/ClientListTable";
import { AddNewClientButton } from "@/components/clients/AddNewClientButton";
import { PageHeader } from "@/components/ui/page-header";

export default function AllClientsPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        className="border-b-0"
        title="All Clients"
        description="View all clients across business, individual, and Diza categories"
        actions={
          <>
            <CategoryFilter value="ALL" />
            <AddNewClientButton />
          </>
        }
      />

      <ClientListTable showCategory />
    </div>
  );
}
