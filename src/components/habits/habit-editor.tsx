"use client";

import { ARCHIVE_COPY } from "@/config/archive";
import { archiveWithUndo } from "@/stores/archive-actions";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { DEFAULT_COUNT_TARGET, DEFAULT_COUNT_UNIT, HABIT_COLORS, MAX_COUNT_TARGET, MAX_UNIT_LENGTH, NEW_HABIT_NAME } from "@/config/habits";
import { WEEKDAY_LETTERS } from "@/config/streak";
import { useHabits } from "@/stores/habits-store";
import type { Habit } from "@/types/habits";

const FIELD = "min-h-11 rounded-xl border border-card-line bg-panel px-3 text-sm text-ink";

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-[13px] font-bold">{label}</span>
      {children}
    </div>
  );
}

/**
 * Edit panel of a habit: name, days, target, color, delete. Everything saves as you change it.
 * The name field takes focus when the panel opens (and a fresh "Thói quen mới" is selected, so typing renames it).
 */
export function HabitEditor({ habit }: { habit: Habit }) {
  const updateHabit = useHabits((s) => s.updateHabit);
  const removeHabit = useHabits((s) => s.removeHabit);
  const nameRef = useRef<HTMLInputElement>(null);
  const counted = habit.target > 0;
  // The number is typed as text so it can be empty for a moment; it is saved as soon as it is a valid count.
  const [targetDraft, setTargetDraft] = useState(String(habit.target || DEFAULT_COUNT_TARGET));

  useEffect(() => {
    const input = nameRef.current;
    if (!input) return;
    input.focus();
    if (input.value === NEW_HABIT_NAME) input.select();
  }, []);

  const toggleDay = (day: number) => {
    const on = habit.days.includes(day);
    if (on && habit.days.length === 1) return; // at least one day
    updateHabit(habit.id, { days: on ? habit.days.filter((d) => d !== day) : [...habit.days, day].sort((a, b) => a - b) });
  };

  return (
    <div className="flex flex-col gap-3.5 rounded-2xl border border-card-line bg-card p-3.5">
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Tên
        <input
          ref={nameRef}
          value={habit.name}
          onChange={(e) => updateHabit(habit.id, { name: e.target.value })}
          className={`${FIELD} font-normal`}
        />
      </label>

      <Group label="Ngày áp dụng">
        <div className="flex flex-wrap gap-1.5">
          {WEEKDAY_LETTERS.map((letter, day) => {
            const on = habit.days.includes(day);
            const last = on && habit.days.length === 1;
            return (
              <Button
                key={letter}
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
        <div className="flex flex-wrap items-center gap-1.5">
          <Button variant="segment" aria-pressed={!counted} onClick={() => updateHabit(habit.id, { target: 0 })} className="text-[13px] font-bold">
            Tick một lần
          </Button>
          <Button
            variant="segment"
            aria-pressed={counted}
            onClick={() => {
              updateHabit(habit.id, { target: habit.target || DEFAULT_COUNT_TARGET, unit: habit.unit || DEFAULT_COUNT_UNIT });
              setTargetDraft(String(habit.target || DEFAULT_COUNT_TARGET));
            }}
            className="text-[13px] font-bold"
          >
            Số lượng
          </Button>
          {counted && (
            <>
              <input
                type="number"
                min={1}
                max={MAX_COUNT_TARGET}
                aria-label="Số lượng mỗi ngày"
                value={targetDraft}
                onChange={(e) => {
                  setTargetDraft(e.target.value);
                  const n = parseInt(e.target.value, 10);
                  if (n > 0) updateHabit(habit.id, { target: Math.min(n, MAX_COUNT_TARGET) });
                }}
                onBlur={() => setTargetDraft(String(habit.target))}
                className={`${FIELD} w-16 px-2.5`}
              />
              <input
                aria-label="Đơn vị"
                placeholder="đơn vị"
                maxLength={MAX_UNIT_LENGTH}
                value={habit.unit}
                onChange={(e) => updateHabit(habit.id, { unit: e.target.value })}
                className={`${FIELD} w-24 px-2.5`}
              />
            </>
          )}
        </div>
      </Group>

      <Group label="Màu">
        <div className="flex flex-wrap gap-0.5">
          {HABIT_COLORS.map((color, i) => {
            const on = habit.color === color;
            return (
              <button
                key={color}
                type="button"
                aria-pressed={on}
                aria-label={`Màu ${i + 1}`}
                onClick={() => updateHabit(habit.id, { color })}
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
        <Button onClick={() => archiveWithUndo("habit", habit.id)} className="text-[13px] font-bold">
          {ARCHIVE_COPY.action}
        </Button>
        <Button variant="danger" onClick={() => removeHabit(habit.id)} className="text-[13px] font-bold">
          Xóa thói quen
        </Button>
      </div>
    </div>
  );
}
