import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type TableSearchBarProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

export function TableSearchBar({
  value,
  onChange,
  placeholder = "Search all fields...",
  className,
}: TableSearchBarProps) {
  return (
    <div className={cn("relative max-w-md", className)}>
      <Search className="table-toolbar-search-icon pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
      <Input
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="table-toolbar-search h-8 border-[#d0d5dd] bg-white pl-9 text-[#101828] shadow-none placeholder:text-[#98a2b3] hover:border-[#1b5c40]"
      />
    </div>
  );
}
