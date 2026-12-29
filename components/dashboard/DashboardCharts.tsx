"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";
import { ArrowRight, ArrowUpRight, Minus, Plus } from "lucide-react";
import { ActivityAction, Role } from "@prisma/client";
import { ComposableMap, Geographies, Geography, ZoomableGroup } from "react-simple-maps";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { StaffAvatar } from "@/components/ui/staff-avatar";
import {
  activityFeedHeadline,
  activityFeedSubtitle,
} from "@/lib/activity-log-display";
import { getActivityRecordHref } from "@/lib/activity-log-routes";
import { formatTableName } from "@/lib/display-text";
import { US_STATES } from "@/lib/us-address";

export type DashboardRecentActivity = {
  id: string;
  userName: string;
  userEmail: string;
  action: ActivityAction;
  module: string;
  description: string;
  entityId: string | null;
  entityLabel: string | null;
  entityPath: string | null;
  createdAt: string;
};

export type DashboardWorkHistoryMonth = {
  label: string;
  count: number;
};

export type DashboardWorkHistoryItem = {
  id: string;
  actionType: string;
  actionDescription: string;
  entityName: string | null;
  entityPath: string | null;
  createdAt: string;
};

export type DashboardStateClients = {
  state: string;
  count: number;
  clients: Array<{ name: string; companyName: string }>;
};

export type DashboardStatusCounts = {
  ACTIVE: number;
  INACTIVE: number;
  PROSPECT: number;
};

export type DashboardChartCounts = {
  clientsByCategory: { BUSINESS: number; INDIVIDUAL: number; DIZA: number };
  clientsByStatus: DashboardStatusCounts;
  clientsByStatusByCategory?: {
    ALL: DashboardStatusCounts;
    BUSINESS: DashboardStatusCounts;
    INDIVIDUAL: DashboardStatusCounts;
    DIZA: DashboardStatusCounts;
  };
  tasksByStatus: { PENDING: number; COMPLETED: number };
  deadlines: { overdue: number; dueSoon: number; later: number; filed: number };
  clientsByState: DashboardStateClients[];
  unspecifiedState: number;
};

const EMPTY_STATUS: DashboardStatusCounts = { ACTIVE: 0, INACTIVE: 0, PROSPECT: 0 };

const EMPTY_CHARTS: DashboardChartCounts = {
  clientsByCategory: { BUSINESS: 0, INDIVIDUAL: 0, DIZA: 0 },
  clientsByStatus: EMPTY_STATUS,
  clientsByStatusByCategory: {
    ALL: EMPTY_STATUS,
    BUSINESS: EMPTY_STATUS,
    INDIVIDUAL: EMPTY_STATUS,
    DIZA: EMPTY_STATUS,
  },
  tasksByStatus: { PENDING: 0, COMPLETED: 0 },
  deadlines: { overdue: 0, dueSoon: 0, later: 0, filed: 0 },
  clientsByState: [],
  unspecifiedState: 0,
};

function ChartHeaderLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-sm font-medium leading-none text-primary hover:underline"
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" />
    </Link>
  );
}

const STATE_NAMES = Object.fromEntries(US_STATES.map((state) => [state.value, state.label]));

const US_MAP_URL = "/maps/states-10m.json";

function stateCodeFromName(name?: string) {
  if (!name) return null;
  if (name === "District of Columbia") return "DC";
  return US_STATES.find((state) => state.label === name)?.value ?? null;
}

const MAP_EMPTY = "#eef3f9";
const MAP_BLUES = ["#e7f3ec", "#b7dcc8", "#6eae8c", "#2f7d57", "#1b5c40"];
const MAP_EMPTY_DARK = "#2a3038";
const MAP_GREENS_DARK = ["#1f4d3a", "#2f7d57", "#4aaa78", "#8fdbb4", "#d4f7e4"];

function useGlassTheme() {
  const [glass, setGlass] = useState(false);

  useEffect(() => {
    const read = () => setGlass(document.documentElement.dataset.theme === "glass");
    read();
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    return () => observer.disconnect();
  }, []);

  return glass;
}

function stateFill(count: number, max: number, glass: boolean) {
  if (count <= 0 || max <= 0) return glass ? MAP_EMPTY_DARK : MAP_EMPTY;
  const scale = glass ? MAP_GREENS_DARK : MAP_BLUES;
  const index = Math.min(scale.length - 1, Math.floor((count / max) * scale.length));
  return scale[index] ?? scale[0];
}

function formatCount(value: number) {
  return value.toLocaleString("en-US");
}

function DonutChart({
  segments,
}: {
  segments: Array<{ label: string; value: number; color: string }>;
}) {
  const total = segments.reduce((sum, item) => sum + item.value, 0);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg viewBox="0 0 104 104" className="h-[92px] w-[92px] shrink-0" aria-hidden>
        <circle cx="52" cy="52" r={radius} fill="none" stroke="var(--color-hairline)" strokeWidth="14" />
        {total > 0
          ? segments.map((segment) => {
              const length = (segment.value / total) * circumference;
              const circle = (
                <circle
                  key={segment.label}
                  className="dash-donut-arc"
                  cx="52"
                  cy="52"
                  r={radius}
                  fill="none"
                  stroke={segment.color}
                  strokeWidth="14"
                  strokeDasharray={`${length} ${circumference - length}`}
                  strokeDashoffset={-offset}
                  strokeLinecap="butt"
                  transform="rotate(-90 52 52)"
                />
              );
              offset += length;
              return circle;
            })
          : null}
        <text
          x="52"
          y="49"
          textAnchor="middle"
          fill="#1c2430"
          fontSize="15"
          fontWeight="700"
          fontFamily="var(--font-display), Plus Jakarta Sans, sans-serif"
        >
          {total}
        </text>
        <text
          x="52"
          y="66"
          textAnchor="middle"
          fill="#64748b"
          fontSize="8"
          fontFamily="Inter, sans-serif"
        >
          clients
        </text>
      </svg>
      <ul className="min-w-0 flex-1 space-y-2 text-[12px]">
        {segments.map((segment) => (
          <li key={segment.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-body">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: segment.color }} />
              {segment.label}
            </span>
            <span className="tabular-nums font-medium text-ink">{segment.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HorizontalBars({
  rows,
}: {
  rows: Array<{ label: string; value: number; color: string }>;
}) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <div className="space-y-3.5">
      {rows.map((row, index) => (
        <div key={row.label}>
          <div className="mb-1 flex items-center justify-between text-[12px]">
            <span className="text-body">{row.label}</span>
            <span className="tabular-nums font-medium text-ink">{row.value}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-hairline">
            <div
              className="dash-bar-x h-full rounded-full"
              style={{
                width: `${(row.value / max) * 100}%`,
                background: row.color,
                animationDelay: `${index * 90}ms`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function VerticalBars({
  rows,
}: {
  rows: Array<{ label: string; value: number; color: string }>;
}) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <div className="flex h-[108px] items-end justify-between gap-2 px-1">
      {rows.map((row, index) => (
        <div key={row.label} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
          <span className="text-[11px] tabular-nums font-medium text-ink">{row.value}</span>
          <div className="flex h-[80px] w-full items-end justify-center">
            <div
              className="dash-bar-y w-8 rounded-t-md"
              style={{
                height: `${Math.max((row.value / max) * 100, row.value > 0 ? 10 : 0)}%`,
                background: row.color,
                animationDelay: `${index * 80}ms`,
              }}
            />
          </div>
          <span className="text-center text-[11px] leading-tight text-body">{row.label}</span>
        </div>
      ))}
    </div>
  );
}

function ClientMap({
  states,
}: {
  states: DashboardStateClients[];
}) {
  const glass = useGlassTheme();
  const byState = useMemo(
    () => Object.fromEntries(states.map((row) => [row.state, row])),
    [states],
  );
  const maxCount = Math.max(...states.map((row) => row.count), 0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [hover, setHover] = useState<{
    code: string;
    x: number;
    y: number;
  } | null>(null);
  const active = hover ? byState[hover.code] : undefined;
  const names = active?.clients ?? [];

  function setHoverFromEvent(code: string, event: { clientX: number; clientY: number }) {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) {
      setHover({ code, x: 0, y: 0 });
      return;
    }
    setHover({
      code,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    });
  }

  return (
    <div
      ref={containerRef}
      className="relative min-h-[220px]"
      onMouseLeave={() => setHover(null)}
    >
      <div className="dash-map-zoom absolute left-0 top-1 z-20 flex flex-col overflow-hidden rounded-md border border-hairline bg-white shadow-sm">
        <button
          type="button"
          className="flex h-7 w-7 items-center justify-center text-ink hover:bg-canvas-soft"
          onClick={() => setZoom((value) => Math.min(4, Number((value + 0.4).toFixed(1))))}
          aria-label="Zoom in"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className="flex h-7 w-7 items-center justify-center border-t border-hairline text-ink hover:bg-canvas-soft"
          onClick={() => setZoom((value) => Math.max(1, Number((value - 0.4).toFixed(1))))}
          aria-label="Zoom out"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
      </div>

      <ComposableMap
        width={800}
        height={500}
        projection="geoAlbersUsa"
        projectionConfig={{ scale: 1000 }}
        className="dash-usa-map mx-auto h-auto w-full max-w-[520px]"
        role="img"
        aria-label="United States map of clients by state"
      >
        <ZoomableGroup zoom={zoom} minZoom={1} maxZoom={4}>
          <Geographies
            geography={US_MAP_URL}
            parseGeographies={(features) =>
              features.filter((feature) => stateCodeFromName(feature.properties?.name as string | undefined))
            }
          >
            {({ geographies }) =>
              geographies.map((geo, index) => {
                const code = stateCodeFromName(geo.properties?.name as string | undefined);
                if (!code) return null;
                const count = byState[code]?.count ?? 0;
                const activeState = hover?.code === code;
                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    tabIndex={0}
                    className={`dash-geo-state${activeState ? " is-active" : ""}`}
                    fill={activeState ? (glass ? "#d4f7e4" : "#1b5c40") : stateFill(count, maxCount, glass)}
                    stroke={glass ? "rgba(255,255,255,0.38)" : "#ffffff"}
                    strokeWidth={0.7}
                    style={{ animationDelay: `${index * 12}ms` }}
                    onMouseEnter={(event) => setHoverFromEvent(code, event)}
                    onMouseMove={(event) => setHoverFromEvent(code, event)}
                    onFocus={() => setHover({ code, x: 180, y: 80 })}
                    aria-label={`${STATE_NAMES[code] ?? code}: ${count} clients`}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>

      {hover ? (
        <div
          className="dash-state-pop pointer-events-none absolute z-20 min-w-[8.5rem] rounded-lg border border-hairline bg-white px-3 py-2 shadow-[var(--shadow-elevated)]"
          style={{
            left: Math.min(hover.x + 14, (containerRef.current?.clientWidth ?? 280) - 160),
            top: Math.max(8, hover.y - 18),
          }}
        >
          <p className="font-display text-[13px] font-semibold text-ink">
            {STATE_NAMES[hover.code] ?? hover.code}
          </p>
          <p className="text-[12px] text-muted-foreground">
            {formatCount(names.length)} client{names.length === 1 ? "" : "s"}
          </p>
          {names.slice(0, 3).map((client, index) => (
            <p key={`${client.name}-${index}`} className="mt-1 truncate text-[11px] text-ink">
              {formatTableName(client.name)}
            </p>
          ))}
          {names.length > 3 ? (
            <p className="mt-0.5 text-[11px] text-muted-foreground">+{names.length - 3} more</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function TopStatesList({
  states,
  showAll = false,
}: {
  states: DashboardStateClients[];
  showAll?: boolean;
}) {
  const glass = useGlassTheme();
  const rows = showAll ? states : states.slice(0, 5);
  const max = Math.max(...rows.map((row) => row.count), 1);

  if (rows.length === 0) {
    return <p className="text-[12px] text-muted-foreground">No state data yet.</p>;
  }

  return (
    <ol className="space-y-3">
      {rows.map((row, index) => (
        <li key={row.state} className="grid grid-cols-[1.25rem_6.5rem_minmax(0,1fr)_2.25rem] items-center gap-2">
          <span className="text-[12px] tabular-nums text-muted-foreground">{index + 1}</span>
          <span className="truncate text-[13px] text-ink">{STATE_NAMES[row.state] ?? row.state}</span>
          <div className="h-1.5 overflow-hidden rounded-full bg-hairline">
            <div
              className="dash-bar-x h-full rounded-full"
              style={{
                width: `${(row.count / max) * 100}%`,
                background: glass ? "#9be7b5" : "#1b5c40",
                animationDelay: `${index * 70}ms`,
              }}
            />
          </div>
          <span className="text-right text-[12px] tabular-nums text-muted-foreground">
            {formatCount(row.count)}
          </span>
        </li>
      ))}
    </ol>
  );
}

function RecentWorkHistoryList({ items }: { items: DashboardWorkHistoryItem[] }) {
  if (items.length === 0) {
    return (
      <p className="pt-2 text-center text-[12px] text-muted-foreground">
        No work recorded yet.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {items.slice(0, 3).map((item) => {
        const body = (
          <>
            <p className="truncate text-[13px] font-medium leading-snug text-ink">
              {item.actionDescription}
            </p>
            {item.entityName ? (
              <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                {item.entityName}
              </p>
            ) : null}
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
            </p>
          </>
        );

        return (
          <li key={item.id} className="py-2.5 first:pt-0">
            {item.entityPath ? (
              <Link href={item.entityPath} className="block hover:opacity-90">
                {body}
              </Link>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ul>
  );
}

function RecentActivityFeed({ items }: { items: DashboardRecentActivity[] }) {
  if (items.length === 0) {
    return (
      <p className="py-6 text-center text-[12px] text-muted-foreground">
        No recent activity yet.
      </p>
    );
  }

  const visible = items.slice(0, 4);

  return (
    <ul>
      {visible.map((item, index) => {
        const href = getActivityRecordHref(item);
        const body = (
          <>
            {index < visible.length - 1 ? (
              <span className="absolute left-[15px] top-8 bottom-0 w-px bg-border" />
            ) : null}
            <StaffAvatar name={item.userName} username={item.userEmail} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-medium leading-snug text-ink">
                {activityFeedHeadline(item)}
              </p>
              <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                {activityFeedSubtitle(item)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
              </p>
            </div>
          </>
        );

        return (
          <li key={item.id} className="pb-4 last:pb-0">
            {href ? (
              <Link href={href} className="relative flex gap-3 hover:opacity-90">
                {body}
              </Link>
            ) : (
              <div className="relative flex gap-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

const STATUS_SEGMENTS = [
  { key: "ACTIVE" as const, label: "Active", color: "#1b5c40" },
  { key: "PROSPECT" as const, label: "Prospect", color: "#d97706" },
  { key: "INACTIVE" as const, label: "Inactive", color: "#98a2b3" },
];

function statusTotal(counts: DashboardStatusCounts) {
  return counts.ACTIVE + counts.PROSPECT + counts.INACTIVE;
}

export function DashboardClientStatusCard({
  charts,
}: {
  charts?: DashboardChartCounts;
}) {
  const grouped = charts?.clientsByStatusByCategory;
  const rows = [
    { label: "Business", counts: grouped?.BUSINESS ?? EMPTY_STATUS },
    { label: "Individual", counts: grouped?.INDIVIDUAL ?? EMPTY_STATUS },
    { label: "Diza", counts: grouped?.DIZA ?? EMPTY_STATUS },
  ];
  const overall = grouped?.ALL ?? charts?.clientsByStatus ?? EMPTY_STATUS;
  const overallTotal = statusTotal(overall);

  return (
    <Card className="panel-card h-full overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <CardTitle className="text-base">Client status</CardTitle>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {overallTotal > 0
              ? `${overall.ACTIVE} active · ${overall.PROSPECT} prospect · ${overall.INACTIVE} inactive`
              : "Active, prospect, and inactive"}
          </p>
        </div>
        <ChartHeaderLink href="/clients">View all</ChartHeaderLink>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-4">
          {rows.map((row) => {
            const total = statusTotal(row.counts);
            return (
              <div key={row.label}>
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <span className="text-body">{row.label}</span>
                  <span className="tabular-nums font-medium text-ink">{total}</span>
                </div>
                <div className="flex h-2.5 overflow-hidden rounded-full bg-hairline">
                  {STATUS_SEGMENTS.map((segment) => {
                    const value = row.counts[segment.key];
                    if (value <= 0 || total <= 0) return null;
                    return (
                      <div
                        key={segment.key}
                        className="dash-bar-x h-full"
                        style={{
                          width: `${(value / total) * 100}%`,
                          background: segment.color,
                        }}
                        title={`${row.label}: ${value} ${segment.label.toLowerCase()}`}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-body">
          {STATUS_SEGMENTS.map((segment) => (
            <li key={segment.key} className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ background: segment.color }} />
              {segment.label}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export function DashboardCharts({
  charts,
  role,
  recentActivity = [],
  workHistoryByMonth = [],
  recentWorkHistory = [],
}: {
  charts?: DashboardChartCounts;
  role?: Role;
  recentActivity?: DashboardRecentActivity[];
  workHistoryByMonth?: DashboardWorkHistoryMonth[];
  recentWorkHistory?: DashboardWorkHistoryItem[];
}) {
  const data = charts ?? EMPTY_CHARTS;
  const showActivityLog = role === Role.ADMIN || role === Role.MANAGER;

  return (
    <div className="space-y-3">
      <div className="grid items-stretch gap-3 lg:grid-cols-3">
        <Card className="panel-card dash-chart-card h-full">
          <CardHeader className="pb-3">
            <CardTitle>Client mix</CardTitle>
            <p className="text-[11px] text-muted-foreground">Business, individual, and Diza</p>
          </CardHeader>
          <CardContent>
            <DonutChart
              segments={[
                { label: "Business", value: data.clientsByCategory.BUSINESS, color: "#1b5c40" },
                { label: "Individual", value: data.clientsByCategory.INDIVIDUAL, color: "#6eae8c" },
                { label: "Diza", value: data.clientsByCategory.DIZA, color: "#98a2b3" },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="panel-card dash-chart-card h-full" style={{ animationDelay: "80ms" }}>
          <CardHeader className="pb-3">
            <CardTitle>Task status</CardTitle>
            <p className="text-[11px] text-muted-foreground">Open vs completed work</p>
          </CardHeader>
          <CardContent>
            <HorizontalBars
              rows={[
                { label: "Pending", value: data.tasksByStatus.PENDING, color: "#d97706" },
                { label: "Completed", value: data.tasksByStatus.COMPLETED, color: "#1b5c40" },
              ]}
            />
          </CardContent>
        </Card>

        <Card className="panel-card dash-chart-card h-full" style={{ animationDelay: "160ms" }}>
          <CardHeader className="pb-3">
            <CardTitle>Deadline pressure</CardTitle>
            <p className="text-[11px] text-muted-foreground">
              Same overdue, due soon, and upcoming counts as the Deadlines page
            </p>
          </CardHeader>
          <CardContent>
            <VerticalBars
              rows={[
                { label: "Overdue", value: data.deadlines.overdue, color: "#ef4444" },
                { label: "Due soon", value: data.deadlines.dueSoon, color: "#f59e0b" },
                { label: "Upcoming", value: data.deadlines.later, color: "#1b5c40" },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid items-stretch gap-3 xl:grid-cols-[minmax(0,1.75fr)_minmax(18rem,0.85fr)]">
        <Card className="panel-card dash-chart-card h-full" style={{ animationDelay: "220ms" }}>
          <CardHeader className="pb-3">
            <CardTitle>Clients by State</CardTitle>
            <p className="text-[11px] text-muted-foreground">
              Hover over a state to see client names
              {data.unspecifiedState > 0 ? ` · ${data.unspecifiedState} without a state` : ""}
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(15rem,0.85fr)]">
              <ClientMap states={data.clientsByState} />
              <div className="flex min-w-0 flex-col">
                <p className="mb-3 text-[13px] font-medium text-ink">Top States</p>
                <TopStatesList states={data.clientsByState} />
                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className="mt-4 inline-flex items-center gap-1 self-end text-[12px] font-medium text-primary hover:underline"
                    >
                      View all states
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>All states</DialogTitle>
                    </DialogHeader>
                    <div className="max-h-[24rem] overflow-y-auto pr-1">
                      <TopStatesList states={data.clientsByState} showAll />
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="panel-card dash-chart-card h-full" style={{ animationDelay: "280ms" }}>
          <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
            <div className="min-w-0">
              <CardTitle>{showActivityLog ? "Recent Activity" : "My work history"}</CardTitle>
              <p className="text-[11px] text-muted-foreground">
                {showActivityLog
                  ? "Latest movement across tasks and reviews."
                  : "Your recorded CRM work over the last six months."}
              </p>
            </div>
            <ChartHeaderLink href={showActivityLog ? "/activity-log" : "/my-work/history"}>
              View all
            </ChartHeaderLink>
          </CardHeader>
          <CardContent>
            {showActivityLog ? (
              <RecentActivityFeed items={recentActivity} />
            ) : (
              <div className="space-y-3">
                <VerticalBars
                  rows={workHistoryByMonth.map((row, index) => ({
                    label: row.label,
                    value: row.count,
                    color: ["#1b5c40", "#2f7d57", "#6eae8c", "#0f766e", "#14523a", "#98a2b3"][index % 6],
                  }))}
                />
                <RecentWorkHistoryList items={recentWorkHistory} />
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
