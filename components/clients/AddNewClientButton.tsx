"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { canEditClientData } from "@/lib/permissions";

export function AddNewClientButton() {
  const { data: session } = useSession();
  const canEdit = !!session?.user?.role && canEditClientData(session.user.role);
  if (!canEdit) return null;

  return (
    <Button asChild>
      <Link href="/clients/new">Add New Client</Link>
    </Button>
  );
}
