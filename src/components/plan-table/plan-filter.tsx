"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { FilterEditor, useChoiceName } from "@/components/plan-table/filter-editor";
import { onMenuKeys } from "@/components/plan-table/option-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { DATE_PRESET_LABEL, FILTER_COPY, FILTER_FIELD_LABEL, FILTER_FIELDS } from "@/config/plan-filter";
import { PLAN_ICONS } from "@/config/plan";
import { useNowMinute } from "@/hooks/use-now";
import { conditionChip, emptyCondition, type FilterField } from "@/lib/plan-filter";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";

const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
const ROW =
  "flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 text-left text-sm text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none";

/**
 * The "Lọc" icon of the toolbar, as in Notion: it opens a list of the fields of a task (a box on top finds one by its name), a field opens what it asks for, and what was set
 * shows as chips under the toolbar (`PlanFilterChips`). The icon turns to the accent color and carries how many conditions are on.
 */
export function PlanFilterButton() {
  const count = usePlan((s) => s.conditions.length);
  const conditions = usePlan((s) => s.conditions);
  const clearConditions = usePlan((s) => s.clearConditions);
  const now = useNowMinute();
  const [open, setOpen] = useState(false);
  const [field, setField] = useState<FilterField | null>(null);
  const [query, setQuery] = useState("");

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setField(null);
      setQuery("");
    }
  };
  const shown = FILTER_FIELDS.filter((f) => fold(f.label).includes(fold(query.trim())));

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-label={count > 0 ? FILTER_COPY.buttonOn(count) : FILTER_COPY.button}
        title={FILTER_COPY.button}
        className={cn(
          "relative grid size-10 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover",
          (count > 0 || open) && "text-accent",
          open && "bg-hover",
        )}
      >
        <Icon d={PLAN_ICONS.filter} size={18} strokeWidth={2} />
        {count > 0 && (
          <span aria-hidden="true" className="absolute top-0.5 right-0 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-accent-ink">
            {count}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="gap-1.5 p-2.5">
        {field === null ? (
          <div onKeyDown={onMenuKeys} className="flex w-[260px] max-w-full flex-col gap-1">
            <input
              type="search"
              aria-label={FILTER_COPY.searchField}
              placeholder={FILTER_COPY.searchField}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && shown[0]) setField(shown[0].id);
              }}
              className="min-h-10 w-full rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
            />
            <div role="menu" aria-label={FILTER_COPY.searchField} className="flex flex-col gap-0.5">
              {shown.map((f) => (
                <button key={f.id} type="button" role="menuitem" data-nav onClick={() => setField(f.id)} className={ROW}>
                  <span className="min-w-0 flex-auto truncate">{f.label}</span>
                  {conditions.some((c) => c.field === f.id) && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />}
                </button>
              ))}
              {shown.length === 0 && <p className="m-0 px-2.5 py-2 text-sm text-muted">{FILTER_COPY.noField}</p>}
            </div>
            {count > 0 && (
              <button type="button" data-nav onClick={() => (clearConditions(), changeOpen(false))} className={cn(ROW, "mt-1 border-t border-card-line text-danger")}>
                {FILTER_COPY.clear}
              </button>
            )}
          </div>
        ) : (
          <>
            <button
              type="button"
              aria-label={FILTER_COPY.back}
              onClick={() => setField(null)}
              className="flex min-h-10 cursor-pointer items-center gap-1.5 self-start rounded-lg border-0 bg-transparent pr-3 pl-1.5 text-sm font-bold text-ink hover:bg-track"
            >
              <Icon d={ICONS.chevronLeft} size={16} strokeWidth={2.2} />
              {FILTER_FIELD_LABEL[field]}
            </button>
            {now && <FilterEditor field={field} now={now} onClose={() => changeOpen(false)} />}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** The conditions that are on, as chips under the toolbar: a chip opens what its field asks for, its ✕ takes it away. Nothing is shown while there are none. */
export function PlanFilterChips() {
  const conditions = usePlan((s) => s.conditions);
  const removeCondition = usePlan((s) => s.removeCondition);
  const clearConditions = usePlan((s) => s.clearConditions);
  const now = useNowMinute();
  const name = useChoiceName();
  const [editing, setEditing] = useState<FilterField | null>(null);
  if (!now || (conditions.length === 0 && editing === null)) return null;
  const words = { field: (f: FilterField) => FILTER_FIELD_LABEL[f], name, preset: (p: keyof typeof DATE_PRESET_LABEL) => DATE_PRESET_LABEL[p], yes: FILTER_COPY.yes, no: FILTER_COPY.no };
  // A chip whose words or ticks were all taken away stays while its editor is open (it would close under the hand), and goes when it closes.
  const shown = editing !== null && !conditions.some((c) => c.field === editing) ? [...conditions, emptyCondition(editing)] : conditions;

  return (
    <div role="group" aria-label={FILTER_COPY.chipsLabel} className="flex basis-full flex-wrap items-center gap-1.5">
      {shown.map((c) => {
        const chip = conditionChip(c, words, now);
        const label = chip.label;
        const value = chip.value === "" || chip.value === "“”" ? "…" : chip.value;
        return (
          <div key={c.field} className="inline-flex min-h-9 items-center rounded-pill border border-card-line bg-card text-[13px] text-ink">
            <Popover open={editing === c.field} onOpenChange={(o) => setEditing(o ? c.field : null)}>
              <PopoverTrigger
                aria-label={FILTER_COPY.chipEdit(label, value)}
                className="flex min-h-9 max-w-[260px] cursor-pointer items-center gap-1.5 rounded-l-pill border-0 bg-transparent pr-1.5 pl-3 text-left text-[13px] hover:bg-hover"
              >
                <span className="shrink-0 font-semibold text-muted">{label}:</span>
                <span className="min-w-0 truncate font-bold">{value}</span>
              </PopoverTrigger>
              <PopoverContent className="p-2.5">
                <FilterEditor field={c.field} now={now} onClose={() => setEditing(null)} />
              </PopoverContent>
            </Popover>
            <button
              type="button"
              aria-label={FILTER_COPY.chipRemove(label)}
              onClick={() => removeCondition(c.field)}
              className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-r-pill border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink"
            >
              <Icon d={PLAN_ICONS.close} size={14} strokeWidth={2.2} />
            </button>
          </div>
        );
      })}
      {conditions.length > 1 && (
        <button type="button" onClick={clearConditions} className="min-h-9 cursor-pointer rounded-pill border-0 bg-transparent px-2.5 text-[13px] font-semibold text-muted hover:bg-hover hover:text-ink">
          {FILTER_COPY.clear}
        </button>
      )}
    </div>
  );
}
