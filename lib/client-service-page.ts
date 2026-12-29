import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { clientHasService } from "@/lib/client-services";

export async function loadClientForServicePage(
  clientId: string,
  serviceHref: string,
) {
  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: {
      id: true,
      name: true,
      category: true,
      companyName: true,
      enabledServices: true,
    },
  });

  if (!client || !clientHasService(client.enabledServices, serviceHref)) {
    notFound();
  }

  return client;
}
