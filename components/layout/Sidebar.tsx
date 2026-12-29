"use client";

import {
  Briefcase,
  Building2,
  Calculator,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ClipboardPlus,
  CreditCard,
  FileBadge,
  FileSpreadsheet,
  Files,
  GitBranch,
  History,
  Landmark,
  LayoutDashboard,
  ListChecks,
  ListTodo,
  Mail,
  MessageCircle,
  Moon,
  NotebookPen,
  Receipt,
  ScrollText,
  Shield,
  StickyNote,
  Sun,
  User,
  UserCheck,
  UserPlus,
  Users,
  Bell,
  BellRing,
  Clock,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { useState, Suspense, useEffect, type ReactNode } from "react";
import { Role } from "@prisma/client";
import { cn } from "@/lib/utils";
import {
  canAssignTasks,
  canAccessBusinessEssentialsPage,
  canEditClientData,
  canManagePtoRequests,
  canManageWorkflow,
  canViewActivityLog,
  canViewDeadlines,
} from "@/lib/permissions";
import { CHAT_UNREAD_POLL_MS, SHELL_BADGE_POLL_MS } from "@/lib/chat";
import { TEAM_NOTIFY_UPDATED_EVENT } from "@/lib/notify-team";
import { NOTIFICATIONS_UPDATED_EVENT } from "@/lib/notification-events";
import { visibleTaskViews } from "@/lib/task-views";
import { prefetchRouteData } from "@/lib/prefetch-routes";
import { usePendingNavigationPath } from "@/hooks/use-pending-navigation";
import { normalizeNavPath } from "@/lib/navigation-pending";

/** Simple accordion — avoids Radix useId hydration mismatches in the sidebar. */
function SidebarSection({
  open,
  onOpenChange,
  triggerClassName,
  contentClassName,
  label,
  icon: Icon,
  iconColorValue,
  chevronColor,
  iconSize,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  triggerClassName: string;
  contentClassName: string;
  label: string;
  icon: LucideIcon;
  iconColorValue: string;
  chevronColor: string;
  iconSize: string;
  children: ReactNode;
}) {
  return (
    <div>
      <button
        type="button"
        className={triggerClassName}
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
      >
        <span className="flex items-center gap-2.5">
          <Icon className={iconSize} color={iconColorValue} />
          {label}
        </span>
        {open ? (
          <ChevronDown className={iconSize} color={chevronColor} />
        ) : (
          <ChevronRight className={iconSize} color={chevronColor} />
        )}
      </button>
      {open ? <div className={contentClassName}>{children}</div> : null}
    </div>
  );
}

const SIDEBAR_THEME_KEY = "sidebar-theme";
type SidebarTheme = "light" | "dark";

const SIDEBAR_LIGHT_ICON = "#475467";
const SIDEBAR_DARK_ICON = "#d0d5dd";

function sidebarIconColor(theme: SidebarTheme, active = false) {
  if (active) return theme === "dark" ? "#ffffff" : "#1b5c40";
  return theme === "dark" ? SIDEBAR_DARK_ICON : SIDEBAR_LIGHT_ICON;
}

function getSidebarStyles(theme: SidebarTheme) {
  const isDark = theme === "dark";

  return {
    isDark,
    theme,
    aside: cn(
      "my-3 ml-3 flex h-[calc(100%-1.5rem)] w-[16.25rem] flex-col rounded-xl border shadow-[var(--shadow-sidebar)] transition-colors",
      isDark
        ? "sidebar-theme-dark border-black bg-black text-white"
        : "sidebar-theme-light border-[#e4e7ec] bg-white",
    ),
    header: cn(
      "flex items-center gap-2.5 border-b px-4 py-4",
      isDark ? "border-white/10 bg-transparent" : "border-[#e4e7ec]",
    ),
    footer: cn(
      "border-t p-3",
      isDark ? "border-white/10 bg-transparent" : "border-[#e4e7ec]",
    ),
    navItem: (active: boolean, _pending = false) =>
      cn(
        "relative flex items-center gap-2 rounded-lg px-2 py-1.5 text-[12px] font-medium leading-snug",
        "transition-colors duration-200",
        active
          ? isDark
            ? "sidebar-nav-active text-white"
            : "bg-[#e8f5ee] text-[#1b5c40]"
          : isDark
            ? "text-white/80 hover:bg-white/10 hover:text-white"
            : "text-body hover:bg-[#f8fafc] hover:text-ink",
      ),
    iconWrap: (_active: boolean) => "flex shrink-0 items-center justify-center",
    trigger: cn(
      "flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[12px] font-medium transition-colors",
      isDark ? "text-white/90 hover:bg-white/10" : "text-ink hover:bg-secondary",
    ),
    iconSize: "h-3.5 w-3.5 shrink-0",
    subBorder: isDark ? "border-white/15" : "border-border",
    toggleTrack: cn(
      "relative h-9 w-[4.25rem] shrink-0 rounded-full border p-0.5 transition-colors duration-300",
      isDark
        ? "border-white/20 bg-black"
        : "border-border bg-secondary",
    ),
    toggleThumb: cn(
      "absolute top-0.5 z-10 flex h-7 w-7 items-center justify-center rounded-full transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
      isDark
        ? "left-[calc(100%-1.95rem)] bg-white text-primary ring-1 ring-white/40"
        : "left-0.5 bg-card text-[#1b5c40] ring-1 ring-border",
    ),
  };
}

function warmRoute(href: string) {
  prefetchRouteData(href);
}

const clientLinks = [
  { href: "/clients", label: "All Clients", icon: Users, exact: true },
  { href: "/clients/new", label: "Add New Client", icon: UserPlus, exact: true },
  { href: "/clients/business", label: "Business Clients", icon: Building2 },
  { href: "/clients/individual", label: "Individual Clients", icon: User },
  { href: "/clients/diza", label: "Diza Clients", icon: Users },
];

const workflowLinks = [
  { href: "/workflow/deadlines", label: "Deadlines", icon: CalendarDays },
  { href: "/workflow/deadline-calendar", label: "Deadline Calendar", icon: CalendarRange },
  { href: "/workflow/additional-work-log", label: "Additional Work Log", icon: FileSpreadsheet },
  { href: "/workflow/mail-tracking", label: "Mail Tracking System", icon: Mail },
  { href: "/workflow/tax-tracker", label: "Old Tax Tracker", icon: Calculator },
  { href: "/workflow/new-tax-tracker", label: "New Tax Tracker", icon: Files },
  { href: "/workflow/franchise-tax-tracker", label: "Franchise Tax Tracker", icon: Landmark },
  { href: "/workflow/annual-report-tracker", label: "Annual Report Tracker", icon: ScrollText },
];

const businessEssentialsLinks = [
  {
    href: "/business-essentials/client-charge-sheet",
    label: "Client Charge Sheet",
    icon: Receipt,
  },
  {
    href: "/business-essentials/budget-subscription",
    label: "Budget Subscription",
    icon: CreditCard,
  },
  {
    href: "/business-essentials/state-business-registration",
    label: "State Business Registration",
    icon: FileBadge,
  },
];

const myWorkLinks = [
  { href: "/my-work/to-do", label: "My To-Do", icon: ListChecks },
  { href: "/my-work/notes", label: "My Notes", icon: StickyNote },
  { href: "/my-work/history", label: "My Work History", icon: NotebookPen },
];

const taskIcons = {
  assign: ClipboardPlus,
  all: ListTodo,
  mine: UserCheck,
  completed: CheckCircle2,
  pending: Clock,
};

function currentNavPath(pathname: string, search: string, pending: string | null) {
  if (pending) return pending;
  return search ? `${pathname}?${search}` : pathname;
}

function isHrefActive(
  href: string,
  displayPath: string,
  options?: { exact?: boolean; taskView?: string }
) {
  const normalizedHref = normalizeNavPath(href);
  const hrefPath = normalizedHref.split("?")[0];
  const displayPathOnly = displayPath.split("?")[0];
  const displayParams = new URLSearchParams(
    displayPath.includes("?") ? displayPath.slice(displayPath.indexOf("?") + 1) : ""
  );

  if (options?.taskView !== undefined) {
    if (displayPathOnly !== "/tasks") return false;
    const view = displayParams.get("view") ?? "all";
    return options.taskView === "all"
      ? view === "all" || !displayParams.get("view")
      : view === options.taskView;
  }

  if (options?.exact) {
    return displayPathOnly === hrefPath;
  }

  if (normalizedHref.includes("?")) {
    return displayPath === normalizedHref;
  }

  return displayPathOnly === hrefPath || displayPathOnly.startsWith(`${hrefPath}/`);
}

function SidebarNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const pendingPath = usePendingNavigationPath();
  const search = searchParams.toString();
  const displayPath = currentNavPath(pathname, search, pendingPath);
  const isNavigating = Boolean(pendingPath);
  const { data: session } = useSession();
  const [clientsOpen, setClientsOpen] = useState(pathname.startsWith("/clients"));
  const [businessEssentialsOpen, setBusinessEssentialsOpen] = useState(
    pathname.startsWith("/business-essentials"),
  );
  const [tasksOpen, setTasksOpen] = useState(pathname.startsWith("/tasks"));
  const [workflowOpen, setWorkflowOpen] = useState(pathname.startsWith("/workflow"));
  const [ptoOpen, setPtoOpen] = useState(
    pathname.startsWith("/pto-sheet") ||
      pathname.startsWith("/pto-request") ||
      pathname.startsWith("/pto-holiday-calendar"),
  );
  const [adminOpen, setAdminOpen] = useState(pathname.startsWith("/admin"));
  const [myWorkOpen, setMyWorkOpen] = useState(pathname.startsWith("/my-work"));
  const [activityUnread, setActivityUnread] = useState(0);
  const [chatUnread, setChatUnread] = useState(0);
  const [teamNotifyUnread, setTeamNotifyUnread] = useState(0);
  const [notificationUnread, setNotificationUnread] = useState(0);
  const [ptoPendingCount, setPtoPendingCount] = useState(0);
  const [sidebarTheme, setSidebarTheme] = useState<SidebarTheme>("dark");
  const styles = getSidebarStyles(sidebarTheme);
  const accessUser = session?.user;
  const isAdmin = accessUser?.role === Role.ADMIN;
  const canSeeActivityLog = !!accessUser && canViewActivityLog(accessUser);
  const canAssign = !!accessUser && canAssignTasks(accessUser);
  const canManagePto = !!accessUser && canManagePtoRequests(accessUser);
  const canSeeWorkflow = !!accessUser && canManageWorkflow(accessUser);
  const canSeeDeadlines = !!accessUser && canViewDeadlines(accessUser);
  const canEditClients = !!accessUser && canEditClientData(accessUser);

  const visibleWorkflowLinks = canSeeWorkflow
    ? workflowLinks
    : workflowLinks.filter(
        (link) =>
          link.href === "/workflow/deadlines" ||
          link.href === "/workflow/deadline-calendar",
      );
  const visibleBusinessEssentialsLinks = businessEssentialsLinks.filter((link) =>
    !!accessUser && canAccessBusinessEssentialsPage(accessUser, link.href),
  );

  const ptoLinks = [
    { href: "/pto-sheet", label: "PTO Sheet", icon: CalendarDays },
    { href: "/pto-holiday-calendar", label: "Holiday Calendar", icon: CalendarRange },
    ...(canManagePto
      ? [
          {
            href: "/pto-request",
            label: "PTO Request",
            icon: ClipboardList,
            showPendingBadge: true,
          },
        ]
      : []),
  ];

  const taskLinks = visibleTaskViews({
    canAssign: !!canAssign,
    canViewMyTask: !!canManagePto,
  });

  useEffect(() => {
    const pathOnly = displayPath.split("?")[0];
    if (pathOnly.startsWith("/clients")) setClientsOpen(true);
    if (pathOnly.startsWith("/business-essentials")) setBusinessEssentialsOpen(true);
    if (pathOnly.startsWith("/tasks")) setTasksOpen(true);
    if (pathOnly.startsWith("/workflow")) setWorkflowOpen(true);
    if (
      pathOnly.startsWith("/pto-sheet") ||
      pathOnly.startsWith("/pto-request") ||
      pathOnly.startsWith("/pto-holiday-calendar")
    ) {
      setPtoOpen(true);
    }
    if (pathOnly.startsWith("/admin")) setAdminOpen(true);
    if (pathOnly.startsWith("/my-work")) setMyWorkOpen(true);
  }, [displayPath]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    async function loadChatUnread() {
      if (cancelled || inFlight) return;
      if (document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const res = await fetch("/api/chat/unread-count", { cache: "no-store" });
        if (res.ok) {
          const data: { count: number } = await res.json();
          if (!cancelled) setChatUnread(data.count);
        }
      } catch {
        // Ignore transient network / HMR failures.
      } finally {
        inFlight = false;
      }
    }

    loadChatUnread();
    const interval = setInterval(loadChatUnread, CHAT_UNREAD_POLL_MS);
    const onFocus = () => loadChatUnread();
    const onUnread = () => loadChatUnread();
    const onVisible = () => {
      if (document.visibilityState === "visible") loadChatUnread();
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener("chat-unread-updated", onUnread);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("chat-unread-updated", onUnread);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    async function loadTeamNotifyUnread() {
      if (cancelled || inFlight) return;
      if (document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const res = await fetch("/api/notify-team/unread-count", { cache: "no-store" });
        if (res.ok) {
          const data: { count: number } = await res.json();
          if (!cancelled) setTeamNotifyUnread(data.count);
        }
      } catch {
        // Ignore transient network / HMR failures.
      } finally {
        inFlight = false;
      }
    }

    loadTeamNotifyUnread();
    const interval = setInterval(loadTeamNotifyUnread, SHELL_BADGE_POLL_MS);
    const onFocus = () => loadTeamNotifyUnread();
    const onUpdated = () => loadTeamNotifyUnread();
    const onVisible = () => {
      if (document.visibilityState === "visible") loadTeamNotifyUnread();
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener(TEAM_NOTIFY_UPDATED_EVENT, onUpdated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(TEAM_NOTIFY_UPDATED_EVENT, onUpdated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let inFlight = false;

    async function loadNotificationUnread() {
      if (cancelled || inFlight) return;
      if (document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const res = await fetch("/api/notifications/unread-count", { cache: "no-store" });
        if (res.ok) {
          const data: { count: number } = await res.json();
          if (!cancelled) setNotificationUnread(data.count);
        }
      } catch {
        // Ignore transient network / HMR failures.
      } finally {
        inFlight = false;
      }
    }

    loadNotificationUnread();
    const interval = setInterval(loadNotificationUnread, SHELL_BADGE_POLL_MS);
    const onFocus = () => loadNotificationUnread();
    const onUpdated = () => loadNotificationUnread();
    const onVisible = () => {
      if (document.visibilityState === "visible") loadNotificationUnread();
    };

    window.addEventListener("focus", onFocus);
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!canSeeActivityLog) {
      setActivityUnread(0);
      return;
    }

    async function loadActivityUnread() {
      try {
        const res = await fetch("/api/activity-log/unread-count", {
          cache: "no-store",
        });
        if (res.ok) {
          const data: { count: number } = await res.json();
          setActivityUnread(data.count);
        }
      } catch {
        // Ignore transient network / HMR failures.
      }
    }

    loadActivityUnread();
    const interval = setInterval(loadActivityUnread, SHELL_BADGE_POLL_MS);
    const onFocus = () => loadActivityUnread();

    window.addEventListener("activity-log-updated", loadActivityUnread);
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("activity-log-updated", loadActivityUnread);
      window.removeEventListener("focus", onFocus);
    };
  }, [canSeeActivityLog]);

  useEffect(() => {
    if (!canManagePto) {
      setPtoPendingCount(0);
      return;
    }

    async function loadPtoPendingCount() {
      try {
        const res = await fetch("/api/pto-sheet/requests/pending-count", {
          cache: "no-store",
        });
        if (res.ok) {
          const data: { count: number } = await res.json();
          setPtoPendingCount(data.count);
        }
      } catch {
        // Ignore transient network / HMR failures.
      }
    }

    loadPtoPendingCount();
    const interval = setInterval(loadPtoPendingCount, SHELL_BADGE_POLL_MS);
    const onFocus = () => loadPtoPendingCount();

    window.addEventListener("pto-requests-updated", loadPtoPendingCount);
    window.addEventListener("focus", onFocus);

    return () => {
      clearInterval(interval);
      window.removeEventListener("pto-requests-updated", loadPtoPendingCount);
      window.removeEventListener("focus", onFocus);
    };
  }, [canManagePto]);

  useEffect(() => {
    const migrated = localStorage.getItem("sidebar-theme-black");
    if (!migrated) {
      localStorage.setItem(SIDEBAR_THEME_KEY, "dark");
      localStorage.setItem("sidebar-theme-black", "1");
      setSidebarTheme("dark");
      return;
    }
    const stored = localStorage.getItem(SIDEBAR_THEME_KEY);
    if (stored === "light" || stored === "dark") {
      setSidebarTheme(stored);
    }
  }, []);

  function toggleSidebarTheme() {
    setSidebarTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      localStorage.setItem(SIDEBAR_THEME_KEY, next);
      return next;
    });
  }

  const iconColor = (active = false) => sidebarIconColor(sidebarTheme, active);
  const chevronColor = sidebarIconColor(sidebarTheme, false);

  const navLink = (
    href: string,
    label: string,
    Icon: LucideIcon,
    exact = false,
    badge?: number
  ) => {
    const active = isHrefActive(href, displayPath, { exact });
    return (
      <Link
        href={href}
        prefetch
        onMouseEnter={() => warmRoute(href)}
        onFocus={() => warmRoute(href)}
        onPointerDown={() => warmRoute(href)}
        aria-current={active ? "page" : undefined}
        aria-busy={isNavigating && active ? true : undefined}
        className={styles.navItem(active, isNavigating && active)}
      >
        <span className={styles.iconWrap(active)}>
          <Icon className={styles.iconSize} color={iconColor(active)} />
        </span>
        <span className="flex-1">{label}</span>
        {badge != null && badge > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </Link>
    );
  };

  return (
    <aside className={styles.aside}>
      <div className={styles.header}>
        <Image
          src="/pta-logo.png"
          alt="Premium Tax Planners Logo"
          width={200}
          height={80}
          className="h-7 w-auto shrink-0 object-contain"
          priority
        />
        <span className="min-w-0">
          <p className={cn("whitespace-nowrap text-[11px] font-semibold leading-none tracking-tight", styles.isDark ? "text-white" : "text-ink")}>
            Premium Tax Planners
          </p>
        </span>
      </div>

      <nav className="sidebar-scroll flex-1 space-y-0.5 overflow-y-auto bg-transparent p-2.5">
        {navLink("/", "Dashboard", LayoutDashboard, true)}

        <SidebarSection
          open={clientsOpen}
          onOpenChange={setClientsOpen}
          triggerClassName={styles.trigger}
          contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
          label="Clients"
          icon={Users}
          iconColorValue={iconColor()}
          chevronColor={chevronColor}
          iconSize={styles.iconSize}
        >
            {clientLinks
              .filter((link) => link.href !== "/clients/new" || canEditClients)
              .map((link) => {
              const active = isHrefActive(link.href, displayPath, { exact: link.exact });
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch
                  onMouseEnter={() => warmRoute(link.href)}
                  onFocus={() => warmRoute(link.href)}
                  onPointerDown={() => warmRoute(link.href)}
                  aria-current={active ? "page" : undefined}
                  className={styles.navItem(active, isNavigating && active)}
                >
                  <span className={styles.iconWrap(active)}>
                    <link.icon className={styles.iconSize} color={iconColor(active)} />
                  </span>
                  {link.label}
                </Link>
              );
            })}
        </SidebarSection>

        {visibleBusinessEssentialsLinks.length > 0 && (
        <SidebarSection
          open={businessEssentialsOpen}
          onOpenChange={setBusinessEssentialsOpen}
          triggerClassName={styles.trigger}
          contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
          label="Business Essentials"
          icon={Briefcase}
          iconColorValue={iconColor()}
          chevronColor={chevronColor}
          iconSize={styles.iconSize}
        >
            {visibleBusinessEssentialsLinks.map((link) => {
              const active = isHrefActive(link.href, displayPath);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch
                  aria-current={active ? "page" : undefined}
                  className={styles.navItem(active, isNavigating && active)}
                >
                  <span className={styles.iconWrap(active)}>
                    <link.icon className={styles.iconSize} color={iconColor(active)} />
                  </span>
                  {link.label}
                </Link>
              );
            })}
        </SidebarSection>
        )}

        <SidebarSection
          open={tasksOpen}
          onOpenChange={setTasksOpen}
          triggerClassName={styles.trigger}
          contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
          label="Tasks"
          icon={ClipboardList}
          iconColorValue={iconColor()}
          chevronColor={chevronColor}
          iconSize={styles.iconSize}
        >
            {taskLinks.map((link) => {
              const Icon = taskIcons[link.value];
              const active = isHrefActive(link.href, displayPath, { taskView: link.value });
              return (
                <Link
                  key={link.value}
                  href={link.href}
                  prefetch
                  onMouseEnter={() => warmRoute(link.href)}
                  onFocus={() => warmRoute(link.href)}
                  onPointerDown={() => warmRoute(link.href)}
                  aria-current={active ? "page" : undefined}
                  className={styles.navItem(active, isNavigating && active)}
                >
                  <span className={styles.iconWrap(active)}>
                    <Icon className={styles.iconSize} color={iconColor(active)} />
                  </span>
                  {link.label}
                </Link>
              );
            })}
        </SidebarSection>

        {canSeeDeadlines && (
        <SidebarSection
          open={workflowOpen}
          onOpenChange={setWorkflowOpen}
          triggerClassName={styles.trigger}
          contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
          label="Work Flow"
          icon={GitBranch}
          iconColorValue={iconColor()}
          chevronColor={chevronColor}
          iconSize={styles.iconSize}
        >
            {visibleWorkflowLinks.map((link) => {
              const active = isHrefActive(link.href, displayPath);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch
                  onMouseEnter={() => warmRoute(link.href)}
                  onFocus={() => warmRoute(link.href)}
                  onPointerDown={() => warmRoute(link.href)}
                  aria-current={active ? "page" : undefined}
                  className={styles.navItem(active, isNavigating && active)}
                >
                  <span className={styles.iconWrap(active)}>
                    <link.icon className={styles.iconSize} color={iconColor(active)} />
                  </span>
                  {link.label}
                </Link>
              );
            })}
        </SidebarSection>
        )}

        <SidebarSection
          open={ptoOpen}
          onOpenChange={setPtoOpen}
          triggerClassName={styles.trigger}
          contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
          label="PTO"
          icon={CalendarDays}
          iconColorValue={iconColor()}
          chevronColor={chevronColor}
          iconSize={styles.iconSize}
        >
            {ptoLinks.map((link) => {
              const active = isHrefActive(link.href, displayPath);
              const badge =
                "showPendingBadge" in link && link.showPendingBadge ? ptoPendingCount : undefined;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch
                  onMouseEnter={() => warmRoute(link.href)}
                  onFocus={() => warmRoute(link.href)}
                  onPointerDown={() => warmRoute(link.href)}
                  aria-current={active ? "page" : undefined}
                  className={styles.navItem(active, isNavigating && active)}
                >
                  <span className={styles.iconWrap(active)}>
                    <link.icon className={styles.iconSize} color={iconColor(active)} />
                  </span>
                  <span className="flex-1">{link.label}</span>
                  {badge != null && badge > 0 && (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-white">
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </Link>
              );
            })}
        </SidebarSection>

        <SidebarSection
          open={myWorkOpen}
          onOpenChange={setMyWorkOpen}
          triggerClassName={styles.trigger}
          contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
          label="My Work"
          icon={ListChecks}
          iconColorValue={iconColor()}
          chevronColor={chevronColor}
          iconSize={styles.iconSize}
        >
          {myWorkLinks.map((link) => {
            const active = isHrefActive(link.href, displayPath);
            return (
              <Link
                key={link.href}
                href={link.href}
                prefetch
                onMouseEnter={() => warmRoute(link.href)}
                onFocus={() => warmRoute(link.href)}
                onPointerDown={() => warmRoute(link.href)}
                aria-current={active ? "page" : undefined}
                className={styles.navItem(active, isNavigating && active)}
              >
                <span className={styles.iconWrap(active)}>
                  <link.icon className={styles.iconSize} color={iconColor(active)} />
                </span>
                {link.label}
              </Link>
            );
          })}
        </SidebarSection>

        {navLink("/chat", "Chat", MessageCircle, false, chatUnread)}
        {navLink("/task-notifications", "Task notification", BellRing, false, teamNotifyUnread)}
        {navLink("/notifications", "Notifications", Bell, false, notificationUnread)}
        {canSeeActivityLog &&
          navLink(
            "/activity-log",
            "Activity Log",
            ScrollText,
            false,
            activityUnread,
          )}

        {isAdmin && (
          <SidebarSection
            open={adminOpen}
            onOpenChange={setAdminOpen}
            triggerClassName={styles.trigger}
            contentClassName={cn("ml-3 mt-0.5 space-y-0.5 border-l pl-2.5", styles.subBorder)}
            label="Admin"
            icon={Shield}
            iconColorValue={iconColor()}
            chevronColor={chevronColor}
            iconSize={styles.iconSize}
          >
              {navLink("/admin/users", "Users", Users)}
              {navLink("/admin/login-history", "Login History", History)}
          </SidebarSection>
        )}
      </nav>

      <div className={cn(styles.footer, "flex items-center justify-center")}>
        <button
          type="button"
          onClick={toggleSidebarTheme}
          aria-label={styles.isDark ? "Switch to light theme" : "Switch to dark theme"}
          title={styles.isDark ? "Light theme" : "Dark theme"}
          className={cn(
            styles.toggleTrack,
            "group focus-visible:outline-none",
          )}
        >
          <span className="pointer-events-none absolute inset-0 flex items-center justify-between px-2.5">
            <Sun
              className={cn(
                "h-3.5 w-3.5 transition-all duration-300",
                styles.isDark
                  ? "scale-90 text-white/40 opacity-60"
                  : "scale-75 text-primary/40 opacity-0",
              )}
            />
            <Moon
              className={cn(
                "h-3.5 w-3.5 transition-all duration-300",
                styles.isDark
                  ? "scale-75 text-white/40 opacity-0"
                  : "scale-90 text-primary/50 opacity-70",
              )}
            />
          </span>
          <span className={cn(styles.toggleThumb, "group-active:scale-95")} aria-hidden>
            {styles.isDark ? (
              <Moon className="h-3.5 w-3.5" />
            ) : (
              <Sun className="h-3.5 w-3.5" />
            )}
          </span>
        </button>
      </div>
    </aside>
  );
}

export function Sidebar() {
  return (
    <Suspense>
      <SidebarNav />
    </Suspense>
  );
}
