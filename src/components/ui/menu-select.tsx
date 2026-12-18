"use client";

import { Icon } from "@/components/icon";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ICONS } from "@/config/icons";
import { MUSIC_ICONS } from "@/config/music";
import { cn } from "@/lib/utils";

/**
 * A choice of one among a few, in place of the browser's own <select> (whose list cannot be styled): a button that shows the current
 * choice (or the `placeholder` while none is chosen) and opens Nexus's rounded menu, with a check on the current one. Long lists scroll.
 */
export function MenuSelect<T extends string>({ label, value, options, onChange, className, placeholder }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (value: T) => void; className?: string; placeholder?: string }) {
  const current = options.find((o) => o.id === value);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: ${current?.label ?? placeholder ?? ""}`}
        className={cn("flex min-h-10 min-w-0 cursor-pointer items-center justify-between gap-2 rounded-xl border border-card-line bg-card px-3 text-left text-[13px] font-semibold text-ink hover:bg-hover", className)}
      >
        <span className={cn("truncate", !current && "font-medium text-muted")}>{current?.label ?? placeholder}</span>
        <Icon d={MUSIC_ICONS.chevron} size={16} className="shrink-0 text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={label} align="start" className="max-h-[min(320px,50dvh)] min-w-[200px] overflow-y-auto">
        {options.map((o) => (
          <DropdownMenuItem key={o.id} onClick={() => onChange(o.id)} className="justify-between gap-3">
            <span className="min-w-0 truncate">{o.label}</span>
            {o.id === value && <Icon d={ICONS.check} size={14} className="shrink-0" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
