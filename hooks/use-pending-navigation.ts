"use client";

import { useSyncExternalStore } from "react";
import {
  getPendingNavigationPath,
  subscribePendingNavigation,
} from "@/lib/navigation-pending";

export function usePendingNavigationPath() {
  return useSyncExternalStore(
    subscribePendingNavigation,
    getPendingNavigationPath,
    () => null
  );
}
