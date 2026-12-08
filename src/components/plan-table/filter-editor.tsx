"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { MiniCalendar } from "@/components/plan-table/mini-calendar";
import { onMenuKeys } from "@/components/plan-table/option-picker";
import { ICONS } from "@/config/icons";
import { DATE_PRESETS, FILTER_COPY, FILTER_FIELD_LABEL, FILTER_FIELDS } from "@/config/plan-filter";
import { SUBJECT_COPY } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { toYmd } from "@/lib/plan-date";
import { conditionOf, type DatePreset, type FilterField, type PlanCondition } from "@/lib/plan-filter";
import { prioOptions, statusOptions } from "@/lib/plan-options";
import { cn } from "@/lib/utils";
import { usePlanOptions } from "@/stores/plan-options-store";
import { usePlan } from "@/stores/plan-store";

const ROW =
  "flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg border-0 bg-transparent px-2.5 text-left text-sm text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none";

/** The round or square mark in front of a row of choices. */
function Mark({ on, round }: { on: boolean; round?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn("grid size-[18px] shrink-0 place-items-center border-2", round ? "rounded-full" : "rounded-[5px]", on ? "border-accent bg-accent" : "border-soft")}
    >
      <Icon d={ICONS.check} size={11} strokeWidth={3.5} className={cn("text-white", !on && "opacity-0")} />
    </span>
  );
}

/** The values of a field with a list (Môn, Trạng thái, Ưu tiên): id and name. Môn starts with Cá nhân (the id ""). */
export function useChoices(field: "subject" | "status" | "prio"): { id: string; name: string }[] {
  const { active } = useSubjectList();
  const statuses = usePlanOptions((s) => s.status);
  const prios = usePlanOptions((s) => s.prio);
  return useMemo(() => {
    if (field === "subject") return [{ id: "", name: SUBJECT_COPY.personal }, ...active.map((s) => ({ id: s.id, name: s.name }))];
    if (field === "status") return statusOptions(statuses).map((o) => ({ id: o.id, name: o.name }));
    return prioOptions(prios).map((o) => ({ id: o.id, name: o.name }));
  }, [field, active, statuses, prios]);
}

/** Every name of an id of these fields, for the chips (an id that is gone shows as itself). */
export function useChoiceName() {
  const subject = useChoices("subject");
  const status = useChoices("status");
  const prio = useChoices("prio");
  return (field: "subject" | "status" | "prio", id: string) => ({ subject, status, prio })[field].find((c) => c.id === id)?.name ?? id;
}

/**
 * What a field of the "Lọc" button asks for: words for Tên việc and Mô tả, a list to tick for Môn, Trạng thái and Ưu tiên, the weeks and months around today (or two days
 * of the calendar) for Hạn chót, Có / Không for the rest. Every change is applied at once; ticking nothing, or clearing the words, takes the condition away.
 */
export function FilterEditor({ field, now, onClose }: { field: FilterField; now: Date; onClose: () => void }) {
  const kind = FILTER_FIELDS.find((f) => f.id === field)?.kind ?? "flag";
  const conditions = usePlan((s) => s.conditions);
  const setCondition = usePlan((s) => s.setCondition);
  const removeCondition = usePlan((s) => s.removeCondition);
  const current = conditionOf(conditions, field);
  const label = FILTER_FIELD_LABEL[field];

  return (
    <div role="group" aria-label={label} onKeyDown={(e) => !e.defaultPrevented && onMenuKeys(e)} className="flex w-[292px] max-w-full flex-col gap-1">
      {kind === "text" && <TextEditor field={field as "title" | "note"} current={current as Extract<PlanCondition, { field: "title" | "note" }> | undefined} label={label} onClose={onClose} />}
      {kind === "choice" && <ChoiceEditor field={field as "subject" | "status" | "prio"} current={current as Extract<PlanCondition, { field: "subject" | "status" | "prio" }> | undefined} />}
      {kind === "date" && <DateEditor now={now} current={current as Extract<PlanCondition, { field: "date" }> | undefined} />}
      {kind === "flag" && (
        <div role="radiogroup" aria-label={label} className="flex flex-col gap-0.5">
          {[true, false].map((on) => (
            <button
              key={String(on)}
              type="button"
              role="radio"
              data-nav
              aria-checked={(current as { on?: boolean } | undefined)?.on === on}
              onClick={() => (setCondition({ field: field as "star" | "links" | "subs", on }), onClose())}
              className={ROW}
            >
              <Mark on={(current as { on?: boolean } | undefined)?.on === on} round />
              {on ? FILTER_COPY.yes : FILTER_COPY.no}
            </button>
          ))}
        </div>
      )}
      {current && (
        <button type="button" data-nav onClick={() => (removeCondition(field), onClose())} className={cn(ROW, "mt-1 border-t border-card-line text-danger")}>
          {FILTER_COPY.remove}
        </button>
      )}
    </div>
  );
}

function TextEditor({ field, current, label, onClose }: { field: "title" | "note"; current: { text: string } | undefined; label: string; onClose: () => void }) {
  const setCondition = usePlan((s) => s.setCondition);
  return (
    <input
      type="search"
      autoFocus
      data-nav
      aria-label={FILTER_COPY.text(label)}
      placeholder={FILTER_COPY.text(label)}
      value={current?.text ?? ""}
      onChange={(e) => setCondition({ field, text: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) onClose();
      }}
      className="min-h-10 w-full rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
    />
  );
}

function ChoiceEditor({ field, current }: { field: "subject" | "status" | "prio"; current: { ids: string[] } | undefined }) {
  const setCondition = usePlan((s) => s.setCondition);
  const choices = useChoices(field);
  const ids = current?.ids ?? [];
  const toggle = (id: string) => setCondition({ field, ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] });
  return (
    <div className="nx-scroll flex max-h-[min(320px,50dvh)] flex-col gap-0.5 overflow-y-auto">
      {choices.map((c) => {
        const on = ids.includes(c.id);
        return (
          <button key={c.id || "personal"} type="button" role="checkbox" data-nav aria-checked={on} onClick={() => toggle(c.id)} className={ROW}>
            <Mark on={on} />
            <span className="min-w-0 truncate">{c.name}</span>
          </button>
        );
      })}
    </div>
  );
}

function DateEditor({ now, current }: { now: Date; current: { value: { preset: DatePreset } | { from: string; to: string } } | undefined }) {
  const setCondition = usePlan((s) => s.setCondition);
  const value = current?.value;
  const range = value && "from" in value ? value : null;
  // The calendar is open while a span is being chosen; the first day taken waits for the second.
  const [picking, setPicking] = useState<{ anchor: string | null } | null>(range ? { anchor: null } : null);
  const today = toYmd(now);

  const pickDay = (ymd: string) => {
    const anchor = picking?.anchor ?? null;
    if (anchor === null) {
      setCondition({ field: "date", value: { from: ymd, to: ymd } });
      setPicking({ anchor: ymd });
    } else {
      setCondition({ field: "date", value: ymd < anchor ? { from: ymd, to: anchor } : { from: anchor, to: ymd } });
      setPicking({ anchor: null });
    }
  };

  return (
    <div className="flex flex-col gap-0.5">
      <div role="radiogroup" aria-label={FILTER_FIELD_LABEL.date} className="flex flex-col gap-0.5">
        {DATE_PRESETS.map((p) => {
          const on = !!value && "preset" in value && value.preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              data-nav
              aria-checked={on}
              onClick={() => (setCondition({ field: "date", value: { preset: p.id } }), setPicking(null))}
              className={ROW}
            >
              <Mark on={on} round />
              {p.label}
            </button>
          );
        })}
        <button type="button" role="radio" data-nav aria-checked={!!range} onClick={() => setPicking(picking ? null : { anchor: null })} className={ROW}>
          <Mark on={!!range} round />
          {FILTER_COPY.rangeOpen}
        </button>
      </div>
      {picking && (
        <div className="flex flex-col gap-1.5 border-t border-card-line pt-2">
          <p aria-live="polite" className="m-0 px-1 text-[13px] font-semibold text-muted">
            {picking.anchor === null ? FILTER_COPY.rangeFrom : FILTER_COPY.rangeTo}
          </p>
          <MiniCalendar value={range?.from ?? ""} today={today} onSelect={pickDay} />
        </div>
      )}
    </div>
  );
}
