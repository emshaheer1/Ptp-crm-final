"use client";

import { useState } from "react";
import type { ClientCategoryName } from "@/lib/client-categories";
import { CategoryFilter } from "@/components/clients/CategoryFilter";
import { ClientListTable, type DizaBrand } from "@/components/clients/ClientListTable";
import { CLIENT_CATEGORY_PLURAL } from "@/lib/client-categories";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type CategoryClientsPageProps = {
  category: ClientCategoryName;
};

export function CategoryClientsPage({ category }: CategoryClientsPageProps) {
  const title = CLIENT_CATEGORY_PLURAL[category] ?? "Clients";
  const [dizaBrand, setDizaBrand] = useState<DizaBrand>("taco-bell");
  const isDiza = category === "DIZA";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-subtitle">
            {isDiza ? "Taco Bell and Little Caesars locations" : `Manage ${title.toLowerCase()}`}
          </p>
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
          {isDiza ? (
            <div className="w-full sm:w-[220px]">
              <Select value={dizaBrand} onValueChange={(value) => setDizaBrand(value as DizaBrand)}>
                <SelectTrigger
                  className="bg-white [&>span]:whitespace-nowrap"
                  aria-label="Diza brand"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="min-w-[220px]">
                  <SelectItem value="taco-bell" className="whitespace-nowrap">
                    Taco Bell
                  </SelectItem>
                  <SelectItem value="little-caesars" className="whitespace-nowrap">
                    Little Caesars
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <CategoryFilter value={category} />
        </div>
      </div>

      <ClientListTable category={category} dizaBrand={isDiza ? dizaBrand : undefined} />
    </div>
  );
}
