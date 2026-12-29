"use client";

import { SessionProvider } from "next-auth/react";
import type { Session } from "next-auth";
import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { ConfirmProvider } from "@/components/ui/confirm-provider";
import { NavigationLoader } from "@/components/layout/NavigationLoader";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import { SessionGate } from "@/components/auth/SessionGate";
import { BootstrapHydrator } from "@/components/layout/BootstrapHydrator";
import { ClearSelectionOnScroll } from "@/components/layout/ClearSelectionOnScroll";
import { ChatPresenceHeartbeat } from "@/components/chat/ChatPresenceHeartbeat";

export function DashboardShell({
  session,
  children,
}: {
  session: Session | null;
  children: React.ReactNode;
}) {
  return (
    <SessionProvider session={session}>
      <BootstrapHydrator />
      <ClearSelectionOnScroll />
      <SessionGate />
      <ChatPresenceHeartbeat />
      <ConfirmProvider>
        <div className="flex h-screen overflow-hidden app-shell">
          <Sidebar />
          <div className="relative flex flex-1 flex-col overflow-hidden bg-canvas">
            <NavigationProgress />
            <TopBar />
            <main className="flex-1 overflow-y-auto px-3 py-3 sm:px-4 lg:px-5">
              <div className="page-surface mx-auto w-full max-w-[1600px] space-y-4">
                <NavigationLoader>{children}</NavigationLoader>
              </div>
            </main>
          </div>
        </div>
      </ConfirmProvider>
    </SessionProvider>
  );
}
