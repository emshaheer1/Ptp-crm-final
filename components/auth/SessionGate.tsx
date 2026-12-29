"use client";

import { useSession, signOut } from "next-auth/react";
import { useEffect, useRef } from "react";
import { hasBrowserSession, clearBrowserSession } from "@/lib/browser-session";

/**
 * Ends stale auth cookies when the CRM is opened in a new browser session.
 * JWT cookies can persist across browser restarts; sessionStorage cannot.
 */
export function SessionGate() {
  const { status } = useSession();
  const checked = useRef(false);

  useEffect(() => {
    if (checked.current || status !== "authenticated") return;
    checked.current = true;

    if (!hasBrowserSession()) {
      clearBrowserSession();
      void signOut({ callbackUrl: "/login" });
    }
  }, [status]);

  return null;
}
