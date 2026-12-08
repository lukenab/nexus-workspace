"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { PlanFilterButton, PlanFilterChips } from "@/components/plan-table/plan-filter";
import { Button } from "@/components/ui/button";
import { PLAN_FILTERS, PLAN_ICONS } from "@/config/plan";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import type { PlanFilter } from "@/types/nexus";

type Props = { counts: Record<PlanFilter, number>; onNewTask: () => void };

export function PlanToolbar({ counts, onNewTask }: Props) {
  const hydrated = usePersistedHydrated();
  const filter = usePlan((s) => s.filter);
  const setFilter = usePlan((s) => s.setFilter);
  const query = usePlan((s) => s.query);
  const setQuery = usePlan((s) => s.setQuery);
  const [searchOpen, setSearchOpen] = useState(false);
  const open = searchOpen || !!query;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-card-line px-[22px] pt-1.5 pb-3">
      <div role="group" aria-label="Lọc việc" className="flex flex-wrap gap-1.5">
        {PLAN_FILTERS.map((f) => (
          <Button
            key={f.id}
            variant="segment"
            size="sm"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
            <span className="tabular-nums opacity-70">{hydrated ? counts[f.id] : ""}</span>
          </Button>
        ))}
      </div>
      <div className="flex-auto" />
      <div className="flex items-center gap-1.5">
        <PlanFilterButton />
        {open && (
          <input
            type="search"
            placeholder="Tìm việc"
            aria-label="Tìm việc"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={() => !query && setSearchOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                setQuery("");
                setSearchOpen(false);
              }
            }}
            className="min-h-10 w-[200px] rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
          />
        )}
        <button
          type="button"
          aria-label="Tìm việc"
          title="Tìm việc"
          aria-expanded={open}
          onClick={() => setSearchOpen(!(searchOpen && !query))}
          className={cn(
            "grid size-10 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover",
            query && "text-accent",
          )}
        >
          <Icon d={PLAN_ICONS.search} size={18} />
        </button>
        <Button
          variant="primary"
          size="sm"
          onClick={onNewTask}
          className="gap-1.5 pr-4 pl-3 shadow-[0_2px_8px_rgba(31,111,120,.3)]"
        >
          <Icon d={PLAN_ICONS.plus} size={18} strokeWidth={2.2} />
          Việc mới
        </Button>
      </div>
      <PlanFilterChips />
    </div>
  );
}
