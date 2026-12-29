import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

type BackLinkProps = {
  href: string;
  children: React.ReactNode;
  className?: string;
};

export function BackLink({ href, children, className }: BackLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "mb-8 inline-flex items-center gap-2.5 text-sm font-medium text-primary transition-colors hover:text-primary-active",
        className,
      )}
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card shadow-[var(--shadow-card)]">
        <ArrowLeft className="h-4 w-4" strokeWidth={2} />
      </span>
      {children}
    </Link>
  );
}
