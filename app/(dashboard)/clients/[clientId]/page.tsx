import { notFound } from "next/navigation";
import { ClientProfile } from "@/components/clients/ClientProfile";
import { auth } from "@/lib/auth";
import { getClientProfileBoard } from "@/lib/client-profile-board";
import { clientProfileSelect } from "@/lib/clients-data";
import { canEditClientData } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ clientId: string }> };

export default async function ClientDetailPage({ params }: Params) {
  const { clientId } = await params;
  const [client, session] = await Promise.all([
    prisma.client.findUnique({
      where: { id: clientId },
      select: clientProfileSelect,
    }),
    auth(),
  ]);

  if (!client) notFound();

  const canEdit = !!session?.user?.role && canEditClientData(session.user.role);
  const board = await getClientProfileBoard(client);

  return (
    <ClientProfile
      key={client.id}
      client={client}
      canEdit={canEdit}
      canModerateNotes={
        session?.user?.role === "ADMIN" || session?.user?.role === "MANAGER"
      }
      currentUserId={session?.user?.id ?? ""}
      activity={board.activity}
      documents={board.documents}
      notes={board.notes}
      deadlines={board.deadlines}
      tasks={board.tasks}
    />
  );
}
