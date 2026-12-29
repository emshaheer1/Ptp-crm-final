"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CLIENT_CATEGORY_PLURAL, ALL_CATEGORIES } from "@/lib/client-categories";
import { notifyNavigationStart } from "@/lib/navigation-events";

type CategoryFilterProps = {
  value: string;
};

export function CategoryFilter({ value }: CategoryFilterProps) {
  const router = useRouter();

  function handleChange(next: string) {
    if (next === "ALL") {
      notifyNavigationStart("/clients");
      router.push("/clients");
      return;
    }
    const paths: Record<string, string> = {
      BUSINESS: "/clients/business",
      INDIVIDUAL: "/clients/individual",
      DIZA: "/clients/diza",
    };
    const href = paths[next] ?? "/clients";
    notifyNavigationStart(href);
    router.push(href);
  }

  return (
    <div className="w-full max-w-xs">
      <Select value={value} onValueChange={handleChange}>
        <SelectTrigger className="bg-white">
          <SelectValue placeholder="Filter by client type" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="ALL">All Clients</SelectItem>
          {ALL_CATEGORIES.map((cat) => (
            <SelectItem key={cat} value={cat}>
              {CLIENT_CATEGORY_PLURAL[cat]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
