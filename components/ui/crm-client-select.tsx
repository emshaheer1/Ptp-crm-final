"use client";

import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

export type CrmClientOption = {
  id: string;
  name: string;
  companyName?: string | null;
};

export function crmClientBusinessName(
  client: { companyName?: string | null } | null | undefined,
) {
  return client?.companyName?.trim() ?? "";
}

export function toCrmClientOption(client: {
  id: string;
  name: string;
  companyName?: string | null;
}): CrmClientOption {
  return {
    id: client.id,
    name: client.name,
    companyName: client.companyName ?? "",
  };
}

type MenuPosition = {
  top: number;
  left: number;
  width: number;
  position: "absolute" | "fixed";
};

function clientLabel(client: CrmClientOption) {
  const company = client.companyName?.trim();
  if (company && company.toLowerCase() !== client.name.trim().toLowerCase()) {
    return `${client.name} · ${company}`;
  }
  return client.name;
}

function matchesQuery(client: CrmClientOption, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return clientLabel(client).toLowerCase().includes(needle);
}

export function CrmClientSelect({
  id,
  clients,
  value,
  onValueChange,
  placeholder = "Select from CRM clients",
  allowClear = false,
  clearLabel = "No client",
}: {
  id?: string;
  clients: CrmClientOption[];
  value: string;
  onValueChange: (clientId: string) => void;
  placeholder?: string;
  allowClear?: boolean;
  clearLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const visible = useMemo(
    () => clients.filter((client) => matchesQuery(client, query)),
    [clients, query],
  );
  const selected = clients.find((client) => client.id === value) ?? null;
  const selectedLabel = selected ? clientLabel(selected) : "";

  function close() {
    setOpen(false);
    setQuery("");
  }

  useLayoutEffect(() => {
    if (!open) {
      setHost(null);
      setMenuPosition(null);
      return;
    }

    const trigger = triggerRef.current;
    if (!trigger) return;

    const dialog = trigger.closest('[role="dialog"]');
    const nextHost = dialog instanceof HTMLElement ? dialog : document.body;
    setHost(nextHost);

    function updatePosition() {
      const currentTrigger = triggerRef.current;
      if (!currentTrigger) return;
      const rect = currentTrigger.getBoundingClientRect();
      if (nextHost !== document.body) {
        const hostRect = nextHost.getBoundingClientRect();
        setMenuPosition({
          position: "absolute",
          top: rect.bottom - hostRect.top + nextHost.scrollTop + 4,
          left: rect.left - hostRect.left + nextHost.scrollLeft,
          width: rect.width,
        });
        return;
      }
      setMenuPosition({
        position: "fixed",
        top: rect.bottom + 4,
        left: rect.left,
        width: rect.width,
      });
    }

    updatePosition();
    nextHost.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      nextHost.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());

    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (rootRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close();
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open]);

  const menu =
    open && host && menuPosition
      ? createPortal(
          <div
            ref={menuRef}
            className="crm-menu z-[80] overflow-hidden rounded-lg border border-border bg-card text-ink shadow-[var(--shadow-elevated)]"
            style={{
              position: menuPosition.position,
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              pointerEvents: "auto",
            }}
            onMouseDown={(event) => {
              if (event.target !== inputRef.current) event.preventDefault();
            }}
          >
            <div className="border-b border-border p-1.5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search clients"
                  autoComplete="off"
                  className="h-8 w-full rounded-md border border-[#d0d5dd] bg-white pl-7 pr-2 text-[12px] text-[#101828] outline-none placeholder:text-[#98a2b3]"
                />
              </div>
            </div>
            <div className="max-h-60 overflow-y-auto p-1.5" role="listbox">
              {allowClear && !query.trim() ? (
                <button
                  type="button"
                  role="option"
                  aria-selected={!value}
                  className={cn(
                    "relative flex w-full cursor-pointer items-center rounded-md py-2 pl-9 pr-3 text-left text-[12px] text-ink outline-none",
                    "hover:bg-primary/10 hover:text-primary",
                    !value && "bg-primary/10 text-primary",
                  )}
                  onClick={() => {
                    onValueChange("");
                    close();
                  }}
                >
                  {!value ? (
                    <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                      <Check className="h-4 w-4 text-primary" />
                    </span>
                  ) : null}
                  <span className="min-w-0 truncate text-muted-foreground">{clearLabel}</span>
                </button>
              ) : null}
              {visible.length === 0 ? (
                <p className="px-2 py-2 text-[12px] text-muted-foreground">No clients found</p>
              ) : (
                visible.map((client) => {
                  const active = client.id === value;
                  return (
                    <button
                      key={client.id}
                      type="button"
                      role="option"
                      aria-selected={active}
                      className={cn(
                        "relative flex w-full cursor-pointer items-center rounded-md py-2 pl-9 pr-3 text-left text-[12px] text-ink outline-none",
                        "hover:bg-primary/10 hover:text-primary",
                        active && "bg-primary/10 text-primary",
                      )}
                      onClick={() => {
                        onValueChange(client.id);
                        close();
                      }}
                    >
                      {active ? (
                        <span className="absolute left-2.5 flex h-4 w-4 items-center justify-center">
                          <Check className="h-4 w-4 text-primary" />
                        </span>
                      ) : null}
                      <span className="min-w-0 truncate">{clientLabel(client)}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          host,
        )
      : null;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        id={id}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "flex h-8 w-full items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5 text-[12px] font-medium text-ink shadow-[var(--shadow-card)] transition-colors",
          "hover:border-hairline-strong hover:bg-canvas-soft",
          "focus:outline-none",
        )}
        onClick={() => {
          if (open) close();
          else setOpen(true);
        }}
      >
        <span className={cn("min-w-0 truncate", !selectedLabel && "text-muted-foreground")}>
          {selectedLabel || placeholder}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>
      {menu}
    </div>
  );
}
