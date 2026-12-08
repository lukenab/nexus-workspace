"use client";

import { useId, useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { REMIND_SPAN_COPY } from "@/config/options";
import { checkSpan, splitMinutes, SPAN_UNITS, stepSpan, UNIT_DEFAULT, UNIT_WORD, type SpanUnit } from "@/lib/remind-span";
import { cn } from "@/lib/utils";

/**
 * The box of "Tùy chỉnh" for how far ahead a reminder comes: a whole number and a unit (phút, giờ, ngày), up to a week. Enter or "Áp dụng" hands the minutes to `onApply`;
 * what does not fit is said under the box and nothing is applied. It starts from the current value.
 */
export function SpanForm({ minutes, onApply }: { minutes: number; onApply: (minutes: number) => void }) {
  const start = minutes > 0 ? splitMinutes(minutes) : { n: 15, unit: "minute" as SpanUnit };
  const [raw, setRaw] = useState(String(start.n));
  const [unit, setUnit] = useState<SpanUnit>(start.unit);
  const [error, setError] = useState<string | null>(null);
  // Whether the person typed the number themselves: a typed number stays when the unit changes, a number that only came from a unit follows the next unit.
  const [typed, setTyped] = useState(false);
  const errorId = useId();

  const submit = (text: string = raw, chosen: SpanUnit = unit) => {
    const r = checkSpan(text, chosen);
    if (r.ok) onApply(r.minutes);
    else setError(REMIND_SPAN_COPY.errors[r.error]);
  };
  /** ArrowUp / ArrowDown and the two small buttons: one more or one less, within what the unit allows. A number stepped to is a number chosen. */
  const step = (dir: 1 | -1) => {
    setRaw((r) => stepSpan(r, unit, dir));
    setTyped(true);
    setError(null);
  };
  /** Takes a unit; unless a number was typed, the box shows that unit's usual number (15 phút, 2 giờ, 1 ngày). Returns the number now in the box. */
  const pickUnit = (u: SpanUnit): string => {
    setUnit(u);
    setError(null);
    if (typed || u === unit) return raw;
    const next = String(UNIT_DEFAULT[u]);
    setRaw(next);
    return next;
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="flex w-[260px] max-w-full flex-col gap-2.5"
    >
      <div className="flex items-center gap-2">
        <div className="relative shrink-0">
          <input
            type="text"
            inputMode="numeric"
            autoFocus
            autoComplete="off"
            aria-label={REMIND_SPAN_COPY.number}
            aria-invalid={error !== null}
            aria-describedby={error ? errorId : undefined}
            value={raw}
            onChange={(e) => {
              setRaw(e.target.value);
              setTyped(true);
              setError(null);
            }}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              step(e.key === "ArrowUp" ? 1 : -1);
            }}
            className={cn("min-h-10 w-[84px] rounded-xl border bg-card pr-8 pl-3 text-center text-sm font-semibold text-ink tabular-nums", error ? "border-danger-line" : "border-card-line")}
          />
          <div className="absolute inset-y-1 right-1 flex w-6 flex-col">
            {([1, -1] as const).map((dir) => (
              <button
                key={dir}
                type="button"
                tabIndex={-1}
                aria-label={dir === 1 ? REMIND_SPAN_COPY.more : REMIND_SPAN_COPY.less}
                // The box keeps the focus (and its selection) while the buttons are pressed.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => step(dir)}
                className="flex flex-1 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink"
              >
                <Icon d={dir === 1 ? ICONS.chevronUp : ICONS.chevron} size={12} strokeWidth={2.4} />
              </button>
            ))}
          </div>
        </div>
        <div role="radiogroup" aria-label={REMIND_SPAN_COPY.unit} className="flex flex-auto gap-1">
          {SPAN_UNITS.map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={u === unit}
              onClick={() => pickUnit(u)}
              // Enter on a unit takes it and applies, like Enter in the box (it would otherwise only press the button again).
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                submit(pickUnit(u), u);
              }}
              className={cn(
                "min-h-10 flex-auto cursor-pointer rounded-xl border px-2 text-[13px] font-semibold",
                u === unit ? "border-selected bg-selected text-selected-ink" : "border-card-line bg-card text-ink hover:bg-hover",
              )}
            >
              {UNIT_WORD[u]}
            </button>
          ))}
        </div>
      </div>
      <p id={errorId} role="alert" className={cn("m-0 text-[13px] text-danger", error === null && "sr-only")}>
        {error ?? ""}
      </p>
      <Button type="submit" variant="primary" size="sm" className="self-end">
        {REMIND_SPAN_COPY.apply}
      </Button>
    </form>
  );
}
