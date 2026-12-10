"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { DEFAULT_COUNT_TARGET, DEFAULT_COUNT_UNIT, HABIT_COLORS, HABIT_MESSAGES, MAX_COUNT_TARGET, NEW_HABIT_NAME, WATER_DEFAULT_TOTAL, WATER_UNIT } from "@/config/habits";
import { ICONS } from "@/config/icons";
import { stepForUnit, stepOf } from "@/lib/habits";
import { cn } from "@/lib/utils";
import { WEEKDAY_LETTERS } from "@/config/streak";
import { deleteWithUndo } from "@/stores/archive-actions";
import { useHabits } from "@/stores/habits-store";
import { useUi } from "@/stores/ui-store";
import type { Habit } from "@/types/habits";

/** A choice in the bar of the goal: it uses the colours of the day buttons when it is the one chosen. */
const SEGMENT =
  "inline-flex min-h-11 flex-auto cursor-pointer items-center justify-center rounded-pill border-0 bg-transparent px-2 text-[13px] font-bold whitespace-nowrap text-ink hover:bg-hover aria-pressed:bg-selected aria-pressed:text-selected-ink";

const FIELD = "min-h-11 rounded-xl border border-card-line bg-panel px-3 text-sm text-ink";

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <span className="text-[13px] font-bold">{label}</span>
      {children}
    </div>
  );
}

type Draft = Pick<Habit, "name" | "days" | "target" | "unit" | "color"> & { step: number };

/** The daily target typed as an amount and the step typed as an amount become the number of steps: 2000 and 500 are 4 steps (never fewer than 1, never more than the most a habit may have). */
const stepsFor = (total: number, step: number) => Math.min(Math.max(Math.round(total / step), 1), MAX_COUNT_TARGET);

/**
 * Edit panel of a habit: name, days, target and color are changed in a draft and kept with "Lưu". A new habit ("+ Thói quen mới")
 * has "Hủy", which removes it again; an existing one has "Xóa", which deletes it with a notice and "Hoàn tác". Esc leaves without saving.
 * The name field takes focus when the panel opens (and a fresh "Thói quen mới" is selected, so typing renames it).
 */
export function HabitEditor({ habit }: { habit: Habit }) {
  const updateHabit = useHabits((s) => s.updateHabit);
  const setEditing = useHabits((s) => s.setEditing);
  const saveNewHabit = useHabits((s) => s.saveNewHabit);
  const discardNewHabit = useHabits((s) => s.discardNewHabit);
  const isNew = useHabits((s) => s.unsavedId === habit.id);
  const notify = useUi((s) => s.notify);
  const nameRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<Draft>({ name: habit.name, days: habit.days, target: habit.target, unit: habit.unit, color: habit.color, step: stepOf(habit) });
  const [error, setError] = useState("");
  const counted = draft.target > 0;
  // The daily amount is typed as text so it can be empty for a moment; the draft takes it as soon as it is valid. `target` of the draft is the number of steps (2000 ml is 4 steps of 500 ml).
  const [totalDraft, setTotalDraft] = useState(String((habit.target || DEFAULT_COUNT_TARGET) * stepOf(habit)));
  const change = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  /** A habit saved with a unit of its own (older ones: "ly", "trang") keeps it as a choice of its own, so it is not lost; the new ones are counted in "lần" or in ml. */
  const [ownUnit] = useState(() => (habit.target > 0 && habit.unit !== DEFAULT_COUNT_UNIT && habit.unit.trim().toLowerCase() !== WATER_UNIT ? habit.unit : ""));
  const unitKey = !counted ? "" : draft.unit.trim().toLowerCase() === WATER_UNIT ? WATER_UNIT : draft.unit === DEFAULT_COUNT_UNIT || draft.unit === "" ? DEFAULT_COUNT_UNIT : draft.unit;
  /** Counts in `unit`: the amount typed starts from what suits it (2000 for ml, 8 for times, what the habit had for its own unit) and the step follows the unit (ml goes by 500). */
  const countIn = (unit: string) => {
    const step = stepForUnit(unit);
    const total = unit === WATER_UNIT ? WATER_DEFAULT_TOTAL : unit === ownUnit ? (habit.target || DEFAULT_COUNT_TARGET) * stepOf(habit) : DEFAULT_COUNT_TARGET;
    change({ unit, step, target: stepsFor(total, step) });
    setTotalDraft(String(stepsFor(total, step) * step));
  };

  /** How a unit is named in the menu, and (shorter, the bar is narrow) in the bar, where the amount shows the unit. */
  const unitLabel = (unit: string) => (unit === WATER_UNIT ? HABIT_MESSAGES.water : unit === DEFAULT_COUNT_UNIT ? HABIT_MESSAGES.times : unit);
  const barLabel = (unit: string) => (unit === WATER_UNIT ? HABIT_MESSAGES.waterShort : unitLabel(unit));

  useEffect(() => {
    const input = nameRef.current;
    if (!input) return;
    input.focus();
    if (input.value === NEW_HABIT_NAME) input.select();
  }, []);

  const toggleDay = (day: number) => {
    const on = draft.days.includes(day);
    if (on && draft.days.length === 1) return; // at least one day
    change({ days: on ? draft.days.filter((d) => d !== day) : [...draft.days, day].sort((a, b) => a - b) });
  };

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    const name = draft.name.trim();
    if (!name) {
      setError(HABIT_MESSAGES.needName);
      nameRef.current?.focus();
      return;
    }
    updateHabit(habit.id, { ...draft, name });
    if (isNew) saveNewHabit();
    setEditing(false);
    notify(HABIT_MESSAGES.saved);
  };
  const cancel = () => (isNew ? discardNewHabit() : setEditing(false));

  return (
    <form
      onSubmit={save}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.nativeEvent.isComposing) cancel();
      }}
      className="flex flex-col gap-5 rounded-2xl border border-card-line bg-card p-3.5"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="nx-habit-name" className="text-[13px] font-bold">
          Tên
        </label>
        <input
          id="nx-habit-name"
          ref={nameRef}
          value={draft.name}
          maxLength={100}
          aria-invalid={error !== ""}
          aria-describedby={error ? "nx-habit-name-error" : undefined}
          onChange={(e) => (change({ name: e.target.value }), setError(""))}
          className={`${FIELD} font-normal`}
        />
        {error && (
          <span id="nx-habit-name-error" role="alert" className="text-xs font-semibold text-danger">
            {error}
          </span>
        )}
      </div>

      <Group label="Ngày áp dụng">
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAY_LETTERS.map((letter, day) => {
            const on = draft.days.includes(day);
            const last = on && draft.days.length === 1;
            return (
              <Button
                key={letter}
                type="button"
                variant="segment"
                aria-pressed={on}
                aria-disabled={last || undefined}
                title={last ? "Cần ít nhất một ngày" : undefined}
                onClick={() => toggleDay(day)}
                className="min-w-11 px-2.5 text-[13px] font-bold"
              >
                {letter}
              </Button>
            );
          })}
        </div>
      </Group>

      <Group label="Mục tiêu">
        <div className="flex items-center gap-2">
          {/* one bar: "Tick một lần" and the count, whose menu chooses what is counted (times, ml, a unit the habit already had); the amount sits at its right once it is counted */}
          <div className="flex min-w-0 flex-auto gap-0.5 rounded-pill border border-card-line bg-card p-0.5">
            <button type="button" aria-pressed={!counted} onClick={() => change({ target: 0 })} className={SEGMENT}>
              Tick một lần
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger aria-pressed={counted} aria-label={`Đếm: ${unitLabel(unitKey)}`} className={cn(SEGMENT, "gap-1")}>
                {barLabel(counted ? unitKey : DEFAULT_COUNT_UNIT)}
                <Icon d={ICONS.chevron} size={12} strokeWidth={2.6} className="shrink-0" />
              </DropdownMenuTrigger>
              <DropdownMenuContent aria-label="Đếm theo" align="end" className="min-w-[170px]">
                {[DEFAULT_COUNT_UNIT, ...(ownUnit ? [ownUnit] : []), WATER_UNIT].map((unit) => (
                  <DropdownMenuItem key={unit} onClick={() => (!counted || unitKey !== unit) && countIn(unit)} className="justify-between gap-3">
                    <span className="min-w-0 truncate">{unitLabel(unit)}</span>
                    {counted && unitKey === unit && <Icon d={ICONS.check} size={14} className="shrink-0" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {counted && (
            <label className="flex min-h-11 w-20 shrink-0 items-center gap-1 rounded-xl border border-card-line bg-panel px-2 focus-within:outline-2 focus-within:outline-(--focus)">
              <input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label={`Số ${draft.unit || DEFAULT_COUNT_UNIT} mỗi ngày`}
                value={totalDraft}
                onChange={(e) => {
                  setTotalDraft(e.target.value);
                  const n = parseInt(e.target.value, 10);
                  if (n > 0) change({ target: stepsFor(n, draft.step) });
                }}
                onBlur={() => setTotalDraft(String(draft.target * draft.step))}
                className={cn("w-full min-w-0 [appearance:textfield] border-0 bg-transparent p-0 text-right font-extrabold text-ink tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none", totalDraft.length >= 5 ? "text-sm" : "text-base")}
              />
              <span aria-hidden="true" className="shrink-0 text-xs text-muted">
                {unitKey === WATER_UNIT ? WATER_UNIT : ""}
              </span>
            </label>
          )}
        </div>
        {counted && <p className="m-0 text-xs text-muted">{HABIT_MESSAGES.amountHint(draft.step, draft.unit)}</p>}
      </Group>

      <Group label="Màu">
        <div className="flex flex-wrap gap-0.5">
          {HABIT_COLORS.map((color, i) => {
            const on = draft.color === color;
            return (
              <button
                key={color}
                type="button"
                aria-pressed={on}
                aria-label={`Màu ${i + 1}`}
                onClick={() => change({ color })}
                style={{ "--hc": color } as CSSProperties}
                className="group/swatch grid size-11 place-items-center rounded-full border-0 bg-transparent p-0"
              >
                <span
                  aria-hidden="true"
                  className="size-[26px] rounded-full border-[3px] border-transparent bg-(--hc) group-aria-pressed/swatch:border-ink-inv group-aria-pressed/swatch:shadow-[0_0_0_2px_var(--hc)]"
                />
              </button>
            );
          })}
        </div>
      </Group>

      <div className="flex flex-wrap items-center gap-2 self-start">
        <Button type="submit" variant="primary" className="px-6 text-[13px] font-bold">
          {HABIT_MESSAGES.save}
        </Button>
        {isNew ? (
          <Button type="button" onClick={cancel} className="text-[13px] font-bold">
            {HABIT_MESSAGES.cancel}
          </Button>
        ) : (
          <Button type="button" variant="danger" onClick={() => deleteWithUndo("habit", habit.id)} className="text-[13px] font-bold">
            {HABIT_MESSAGES.remove}
          </Button>
        )}
      </div>
    </form>
  );
}
