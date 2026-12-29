import { DizaBookkeepingTasks } from "@/components/clients/DizaBookkeepingTasks";
import { BackLink } from "@/components/ui/back-link";

export default function DizaBookkeepingPage() {
  return (
    <div>
      <BackLink href="/clients/diza">Back to Diza Clients</BackLink>
      <DizaBookkeepingTasks />
    </div>
  );
}
