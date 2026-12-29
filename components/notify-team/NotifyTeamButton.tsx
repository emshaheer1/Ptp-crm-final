"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BellPlus } from "lucide-react";
import { Role } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { readPageCache } from "@/lib/page-cache";
import { clientsPageCacheKey } from "@/lib/clients-page-cache";
import {
  NOTIFY_TEAM_MESSAGES,
  NOTIFY_TEAM_ROLES,
  getNotifyTeamPageContext,
  isNotifyTeamPage,
  notifyTeamUpdated,
  pagePathForNotify,
} from "@/lib/notify-team";

type Recipient = {
  id: string;
  firstName: string;
  username: string;
  role: Role;
};

type ClientOption = { id: string; name: string };

export function NotifyTeamButton() {
  const pathname = usePathname();
  const visible = isNotifyTeamPage(pathname);
  const [open, setOpen] = useState(false);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [clients, setClients] = useState<ClientOption[]>(
    () =>
      readPageCache<ClientOption[]>(clientsPageCacheKey())?.map((c) => ({
        id: c.id,
        name: c.name,
      })) ?? [],
  );
  const [role, setRole] = useState<Role | "">("");
  const [recipientId, setRecipientId] = useState("");
  const [messageKey, setMessageKey] = useState("");
  const [clientValue, setClientValue] = useState("");
  const [documentLabel, setDocumentLabel] = useState("CRM");
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const didPrefillClient = useRef(false);

  const namedRecipients = useMemo(
    () => (role ? recipients.filter((user) => user.role === role) : []),
    [recipients, role],
  );

  useEffect(() => {
    if (!open) return;

    const context = getNotifyTeamPageContext(pathname);
    setDocumentLabel(context.document);
    setClientValue("");
    setRole("");
    setRecipientId("");
    setMessageKey("");
    setError("");
    setSent(false);
    didPrefillClient.current = false;
  }, [open, pathname]);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const usersRes = await fetch("/api/notify-team/recipients", { cache: "no-store" });
        if (!cancelled && usersRes.ok) {
          setRecipients(await usersRes.json());
        }

        const cachedClients = readPageCache<ClientOption[]>(clientsPageCacheKey());
        if (cachedClients?.length) {
          if (!cancelled) {
            setClients(cachedClients.map((c) => ({ id: c.id, name: c.name })));
          }
        } else {
          const clientsRes = await fetch("/api/clients", { cache: "no-store" });
          if (!cancelled && clientsRes.ok) {
            const data: ClientOption[] = await clientsRes.json();
            setClients(data.map((c) => ({ id: c.id, name: c.name })));
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      didPrefillClient.current = false;
      return;
    }
    if (didPrefillClient.current) return;
    const context = getNotifyTeamPageContext(pathname);
    if (!context.clientId) {
      didPrefillClient.current = true;
      return;
    }
    if (clients.some((client) => client.id === context.clientId)) {
      setClientValue(context.clientId);
      didPrefillClient.current = true;
    }
  }, [open, pathname, clients]);

  const canSend = Boolean(role && recipientId && messageKey && clientValue && documentLabel.trim());

  async function handleSend() {
    if (!canSend) {
      setError("Fill in all fields before sending.");
      return;
    }

    const selectedClient = clients.find((client) => client.id === clientValue);
    if (!selectedClient) {
      setError("Select a client.");
      return;
    }

    setSending(true);
    setError("");

    const res = await fetch("/api/notify-team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientId,
        messageKey,
        documentLabel,
        clientId: selectedClient.id,
        clientName: selectedClient.name,
        pagePath: pagePathForNotify(pathname, selectedClient.id),
      }),
    });

    setSending(false);

    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(typeof data?.error === "string" ? data.error : "Could not send notification.");
      return;
    }

    setSent(true);
    notifyTeamUpdated();
    window.setTimeout(() => setOpen(false), 900);
  }

  useEffect(() => {
    if (!visible) setOpen(false);
  }, [visible]);

  if (!visible) return null;

  return (
    <>
      <Button
        type="button"
        size="sm"
        className="h-10 gap-1.5 px-3 sm:px-3.5"
        onClick={() => setOpen(true)}
      >
        <BellPlus className="h-4 w-4" />
        <span className="hidden sm:inline">Notify Team</span>
        <span className="sm:hidden">Notify</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Notify Team</DialogTitle>
            <DialogDescription>
              Send a task notification to one selected admin, manager, or employee.
            </DialogDescription>
          </DialogHeader>

          {sent ? (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              Notification sent to the selected person only.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>
                  Document <span className="text-red-500">*</span>
                </Label>
                <Input value={documentLabel} readOnly required />
              </div>

              <div className="space-y-2">
                <Label>
                  Select Admin, Manager or Employee <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={role || undefined}
                  onValueChange={(value) => {
                    setRole(value as Role);
                    setRecipientId("");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select a role" />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTIFY_TEAM_ROLES.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>
                  Name <span className="text-red-500">*</span>
                </Label>
                <Select
                  value={recipientId || undefined}
                  onValueChange={setRecipientId}
                  disabled={!role || loading}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        !role
                          ? "Select a role first"
                          : loading
                            ? "Loading names..."
                            : namedRecipients.length === 0
                              ? "No people in this role"
                              : "Select a name"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {namedRecipients.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.firstName || user.username}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>
                  Message <span className="text-red-500">*</span>
                </Label>
                <Select value={messageKey || undefined} onValueChange={setMessageKey}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a message" />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTIFY_TEAM_MESSAGES.map((item) => (
                      <SelectItem key={item.key} value={item.key}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>
                  Client <span className="text-red-500">*</span>
                </Label>
                <Select value={clientValue || undefined} onValueChange={setClientValue}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((client) => (
                      <SelectItem key={client.id} value={client.id}>
                        {client.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {error ? <p className="text-sm text-red-600">{error}</p> : null}

              <Button
                type="button"
                className="w-full"
                disabled={sending || !canSend}
                onClick={() => void handleSend()}
              >
                {sending ? "Sending..." : "Send notification"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
