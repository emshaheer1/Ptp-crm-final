"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CircleDashed, ListTodo, ScrollText } from "lucide-react";
import { MY_WORK_SUMMARY_CACHE_KEY } from "@/lib/my-work";
import { useCachedFetch } from "@/hooks/use-cached-fetch";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Summary = {
  todayTodos: number;
  completed: number;
  remaining: number;
  activitiesToday: number;
};

const stats = [
  {
    key: "todayTodos",
    label: "Today's To-Dos",
    hint: "On your list today",
    icon: ListTodo,
    well: "bg-primary/10 text-primary",
  },
  {
    key: "completed",
    label: "Completed",
    hint: "Finished today",
    icon: CheckCircle2,
    well: "bg-emerald-50 text-emerald-700",
  },
  {
    key: "remaining",
    label: "Remaining",
    hint: "Still open",
    icon: CircleDashed,
    well: "bg-amber-50 text-amber-700",
  },
  {
    key: "activitiesToday",
    label: "Activities Today",
    hint: "CRM work logged",
    icon: ScrollText,
    well: "bg-slate-100 text-slate-600",
  },
] as const;

export function MyWorkSummary({ refreshKey = 0 }: { refreshKey?: number }) {
  const { data, refresh } = useCachedFetch<Summary>({
    cacheKey: MY_WORK_SUMMARY_CACHE_KEY,
    url: "/api/my-work/summary",
  });
  const [summary, setSummary] = useState<Summary>({
    todayTodos: 0,
    completed: 0,
    remaining: 0,
    activitiesToday: 0,
  });

  useEffect(() => {
    if (data) setSummary(data);
  }, [data]);

  useEffect(() => {
    if (refreshKey) void refresh();
  }, [refreshKey, refresh]);

  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {stats.map((stat) => {
        const Icon = stat.icon;
        return (
          <Card key={stat.key} className="stat-card p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-muted-foreground">
                  {stat.label}
                </p>
                <p className="mt-1.5 text-[1.35rem] font-semibold leading-none tabular-nums tracking-tight text-ink">
                  {summary[stat.key]}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">{stat.hint}</p>
              </div>
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
                  stat.well,
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
