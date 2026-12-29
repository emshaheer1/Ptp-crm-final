"use client";

import Image from "next/image";
import { User } from "lucide-react";
import { staffAvatarSrc } from "@/lib/staff-avatars";
import { cn } from "@/lib/utils";

type StaffAvatarSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASS: Record<StaffAvatarSize, string> = {
  xs: "h-7 w-7",
  sm: "h-8 w-8",
  md: "h-11 w-11",
  lg: "h-14 w-14",
};

const ICON_CLASS: Record<StaffAvatarSize, string> = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

function PresenceDot({
  online,
  onDark,
}: {
  online: boolean;
  onDark?: boolean;
}) {
  return (
    <span
      className={cn(
        "absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full",
        onDark ? "ring-2 ring-primary" : "ring-2 ring-white",
        online ? "bg-emerald-400" : "bg-slate-300",
      )}
      title={online ? "Online" : "Offline"}
    />
  );
}

export function StaffAvatar({
  name,
  username,
  online,
  size = "md",
  onDark = false,
  isGroup = false,
  className,
}: {
  name: string;
  username?: string | null;
  online?: boolean;
  size?: StaffAvatarSize;
  onDark?: boolean;
  isGroup?: boolean;
  className?: string;
}) {
  const src = isGroup ? "/pta-logo.png" : staffAvatarSrc(name, username);

  return (
    <span className={cn("relative shrink-0", className)} title={name}>
      <span
        className={cn(
          "flex items-center justify-center overflow-hidden rounded-full",
          SIZE_CLASS[size],
          src
            ? isGroup
              ? "bg-white p-[3px] ring-1 ring-black/10"
              : "bg-slate-100 ring-1 ring-black/5"
            : onDark
              ? "bg-white/20 text-white ring-1 ring-white/30"
              : "bg-primary/10 text-primary ring-1 ring-primary/15",
        )}
      >
        {src ? (
          <Image
            src={src}
            alt={name}
            width={96}
            height={96}
            className={cn(
              "h-full w-full",
              isGroup ? "object-contain" : "object-cover",
            )}
          />
        ) : (
          <User className={ICON_CLASS[size]} strokeWidth={2} />
        )}
      </span>
      {online !== undefined && <PresenceDot online={online} onDark={onDark} />}
    </span>
  );
}
