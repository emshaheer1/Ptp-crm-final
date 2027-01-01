"use client";

import { ChevronDown, LogOut } from "lucide-react";
import { useSession, signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { RoleText } from "@/components/admin/RoleBadge";
import { StaffAvatar } from "@/components/ui/staff-avatar";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { NotificationsBell } from "@/components/notifications/NotificationsBell";
import { NotifyTeamButton } from "@/components/notify-team/NotifyTeamButton";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { LoadingOverlay } from "@/components/ui/loading";
import { clearAppCache } from "@/lib/warm-app-cache";
import { clearBrowserSession } from "@/lib/browser-session";
import type { Role } from "@prisma/client";

export function TopBar() {
  const { data: session } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const [menuReady, setMenuReady] = useState(false);

  const displayName = session?.user?.firstName ?? "User";
  const username = session?.user?.username ?? "";
  const role = session?.user?.role as Role | undefined;

  useEffect(() => {
    setMenuReady(true);
  }, []);

  function handleLogout() {
    setLoggingOut(true);
    clearBrowserSession();
    clearAppCache();
    void signOut({ callbackUrl: "/login" });
  }

  const userMenuButton = (
    <Button
      variant="ghost"
      className="h-10 gap-2.5 rounded-md px-2 font-normal"
      type="button"
    >
      <StaffAvatar name={displayName} username={username} size="sm" />
      <span className="hidden text-left sm:block">
        <span className="block text-sm font-medium text-ink">{displayName}</span>
        {role && (
          <span className="block text-[11px]">
            <RoleText role={role} className="text-[11px] font-normal" />
          </span>
        )}
      </span>
      <ChevronDown className="h-4 w-4 text-muted-foreground" />
    </Button>
  );

  return (
    <>
      {loggingOut && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-canvas/90 backdrop-blur-[1px]"
          aria-live="polite"
          aria-busy="true"
        >
          <LoadingOverlay message="Logging out" minHeight="min-h-0" />
        </div>
      )}
      <header className="relative z-[80] mx-3 mt-3 flex h-16 items-center justify-between overflow-visible rounded-xl border border-[#e4e7ec] bg-white px-4 shadow-[var(--shadow-card)] sm:px-5">
      <div className="relative z-[90] flex max-w-xl flex-1 items-center overflow-visible">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3">
        <NotifyTeamButton />
        <ThemeToggle />
        <NotificationsBell />

        {menuReady ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>{userMenuButton}</DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal normal-case tracking-normal">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-ink">{displayName}</span>
                  {role && <RoleText role={role} className="text-xs" />}
                  {username && (
                    <span className="text-xs font-normal text-muted-foreground">@{username}</span>
                  )}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  handleLogout();
                }}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="h-4 w-4" />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          userMenuButton
        )}
      </div>
    </header>
    </>
  );
}
