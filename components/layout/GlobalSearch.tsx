"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Building2, FileText, Search, User } from "lucide-react";
import { Role } from "@prisma/client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Input } from "@/components/ui/input";
import { searchNavigation } from "@/lib/global-search";
import { notifyNavigationStart } from "@/lib/navigation-events";
import { canAccessProtectedPath, canAssignTasks, canManageWorkflow } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { formatTableEmail, formatTableName } from "@/lib/display-text";

type ClientResult = {
  id: string;
  name: string;
  email: string | null;
};

export function GlobalSearch() {
  const router = useRouter();
  const { data: session } = useSession();
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [clients, setClients] = useState<ClientResult[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const accessUser = session?.user;
  const isAdmin = accessUser?.role === Role.ADMIN;
  const canAssign = !!accessUser && canAssignTasks(accessUser);
  const canAccessManagerPages = !!accessUser && canManageWorkflow(accessUser);

  const pageResults = useMemo(
    () =>
      searchNavigation(query, {
        isAdmin,
        canAssign,
        canAccessManagerPages,
        canAccessHref: accessUser
          ? (href) => canAccessProtectedPath(accessUser, href)
          : undefined,
        limit: 8,
      }),
    [query, isAdmin, canAssign, canAccessManagerPages, accessUser],
  );

  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setClients([]);
      setLoadingClients(false);
      return;
    }

    setLoadingClients(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/clients?search=${encodeURIComponent(q)}`);
        if (res.ok) {
          setClients(await res.json());
        } else {
          setClients([]);
        }
      } finally {
        setLoadingClients(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, pageResults.length, clients.length]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !dropdownRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalResults = pageResults.length + clients.length;
  const showDropdown = open && query.trim().length > 0;

  useEffect(() => {
    if (!showDropdown) return;

    function updateMenuPosition() {
      const anchor = containerRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      setMenuStyle({
        position: "fixed",
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width,
        zIndex: 220,
      });
    }

    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [showDropdown, query, totalResults]);

  function navigate(href: string) {
    notifyNavigationStart(href);
    router.push(href);
    setOpen(false);
    setQuery("");
  }

  function handleSelectPage(href: string) {
    navigate(href);
  }

  function handleSelectClient(clientId: string) {
    navigate(`/clients/${clientId}`);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showDropdown || totalResults === 0) {
      if (event.key === "Escape") setOpen(false);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalResults);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalResults) % totalResults);
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (activeIndex < pageResults.length) {
        handleSelectPage(pageResults[activeIndex].href);
        return;
      }
      const client = clients[activeIndex - pageResults.length];
      if (client) handleSelectClient(client.id);
      return;
    }

    if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative z-[90] w-full">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search pages, workflow, clients..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => query.trim() && setOpen(true)}
          onKeyDown={handleKeyDown}
          className="h-10 w-full rounded-full border-border bg-canvas pl-10 text-[13px] shadow-none focus-visible:bg-card"
          role="combobox"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          aria-controls="global-search-results"
        />
      </div>

      {mounted && showDropdown && typeof menuStyle.top === "number"
        ? createPortal(
            <div
              ref={dropdownRef}
              id="global-search-results"
              className="global-search-menu crm-menu max-h-[min(24rem,70vh)] overflow-y-auto rounded-xl border border-border bg-card shadow-[var(--shadow-elevated)]"
              style={menuStyle}
              role="listbox"
            >
              {pageResults.length > 0 && (
                <div className="p-1">
                  <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Pages
                  </p>
                  {pageResults.map((page, index) => {
                    const isActive = activeIndex === index;
                    return (
                      <button
                        key={page.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-md px-3 py-2 text-left text-sm leading-snug transition-colors",
                          isActive ? "bg-brand-soft" : "hover:bg-canvas-soft",
                        )}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => handleSelectPage(page.href)}
                      >
                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        <span className="min-w-0">
                          <span className="block font-medium text-ink">{page.title}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">{page.section}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {(clients.length > 0 || loadingClients) && (
                <div className="border-t p-1">
                  <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Clients
                  </p>
                  {loadingClients && clients.length === 0 && (
                    <p className="px-3 py-2 text-sm text-muted-foreground">Searching clients...</p>
                  )}
                  {clients.map((client, index) => {
                    const resultIndex = pageResults.length + index;
                    const isActive = activeIndex === resultIndex;
                    return (
                      <button
                        key={client.id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        className={cn(
                          "flex w-full items-start gap-3 rounded-md px-3 py-2 text-left text-sm leading-snug transition-colors",
                          isActive ? "bg-brand-soft" : "hover:bg-canvas-soft",
                        )}
                        onMouseEnter={() => setActiveIndex(resultIndex)}
                        onClick={() => handleSelectClient(client.id)}
                      >
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink">
                            {formatTableName(client.name)}
                          </span>
                          {client.email ? (
                            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                              {formatTableEmail(client.email)}
                            </span>
                          ) : (
                            <span className="mt-0.5 block text-xs text-muted-foreground">Client profile</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {!loadingClients && totalResults === 0 && (
                <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                  <User className="mx-auto mb-2 h-5 w-5 opacity-50" />
                  No pages or clients found for &quot;{query.trim()}&quot;
                </div>
              )}

              {totalResults > 0 && (
                <div className="border-t px-3 py-2 text-[11px] text-muted-foreground">
                  Use ↑ ↓ to navigate, Enter to open
                </div>
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
