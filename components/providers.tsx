"use client";

import { SessionProvider } from "next-auth/react";
import { useEffect } from "react";
import { InspectGuard } from "@/components/security/InspectGuard";
import { notifyActivityLogUpdated } from "@/lib/activity-log-events";

function ActivityLogBadgeSync() {
  useEffect(() => {
    const originalFetch = window.fetch.bind(window);

    window.fetch = async (input, init) => {
      const response = await originalFetch(input, init);

      try {
        const method = (init?.method ?? "GET").toUpperCase();
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;

        if (
          response.ok &&
          method !== "GET" &&
          method !== "HEAD" &&
          !url.includes("/api/activity-log") &&
          !url.includes("/api/auth") &&
          !url.includes("/api/notifications/unread-count") &&
          !url.includes("/api/activity-log/unread-count")
        ) {
          notifyActivityLogUpdated();
        }
      } catch {
        // Ignore URL parsing issues.
      }

      return response;
    };

    return () => {
      window.fetch = originalFetch;
    };
  }, []);

  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <InspectGuard />
      <ActivityLogBadgeSync />
      {children}
    </SessionProvider>
  );
}
