"use client";

import { getNavigationSkeleton } from "@/lib/navigation-skeletons";

export function NavigationSkeleton({ path }: { path: string }) {
  const Skeleton = getNavigationSkeleton(path);
  return <Skeleton />;
}
