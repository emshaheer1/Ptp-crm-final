"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { CHAT_PRESENCE_INTERVAL_MS } from "@/lib/chat";

export function ChatPresenceHeartbeat() {
  const { status } = useSession();

  useEffect(() => {
    if (status !== "authenticated") return;

    let cancelled = false;

    async function beat() {
      if (cancelled || document.visibilityState === "hidden") return;
      try {
        await fetch("/api/chat/presence", {
          method: "POST",
          credentials: "same-origin",
          cache: "no-store",
        });
      } catch {
        // ignore transient network errors
      }
    }

    void beat();
    const interval = setInterval(() => void beat(), CHAT_PRESENCE_INTERVAL_MS);
    const onFocus = () => void beat();
    const onVisible = () => {
      if (document.visibilityState === "visible") void beat();
    };

    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [status]);

  return null;
}
