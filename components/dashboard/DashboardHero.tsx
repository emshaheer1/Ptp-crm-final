"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { StaffAvatar } from "@/components/ui/staff-avatar";
import { APP_TIMEZONE, zonedDateParts } from "@/lib/timezone";

function greetingName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

function greetingForHour(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatHeroDate(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

function formatHeroTime(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    timeZoneName: "short",
    timeZone: APP_TIMEZONE,
  }).format(date);
}

export function DashboardHero({ firstName }: { firstName: string }) {
  const { data: session } = useSession();
  const [now, setNow] = useState(() => new Date());
  const fullName = firstName || session?.user?.firstName || "";
  const name = greetingName(fullName);
  const username = session?.user?.username ?? null;

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <section className="overflow-hidden rounded-xl bg-[#0f3d2c] px-5 py-5 text-white shadow-[var(--shadow-card)] sm:px-6 sm:py-6">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/70">
            Premium Tax Planners
          </p>
          <h1
            className="mt-1.5 flex items-center gap-2.5 font-display !text-[22px] font-semibold tracking-tight !text-white"
            suppressHydrationWarning
          >
            <span>
              {greetingForHour(zonedDateParts(now).hour)}, {name}
            </span>
            <StaffAvatar
              name={fullName}
              username={username}
              size="md"
              onDark
              className="shrink-0"
            />
          </h1>
          <p className="mt-2.5 text-[12px] text-white/70" suppressHydrationWarning>
            {formatHeroDate(now)} · {formatHeroTime(now)}
          </p>
        </div>
        <p className="hidden max-w-[220px] text-[12px] leading-snug text-white/80 sm:block">
          Organized clients. Smarter workflows. Stronger outcomes.
        </p>
      </div>
    </section>
  );
}
