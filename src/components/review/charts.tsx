import type { Segment } from "@/lib/review";
import { cn } from "@/lib/utils";

export type Bar = {
  key: string;
  /** Under the bar; empty for the days that would crowd the row. */
  label: string;
  value: number;
  /** What the value says, for the tooltip and the screen reader ("3 việc"). */
  text: string;
  /** A day that has not come: no bar. */
  future: boolean;
  /** The day the page is about (when the chart shows more days than the period). */
  selected: boolean;
};

/** Bars per day. Plain HTML so the text stays crisp; the bars are hidden from screen readers and the whole chart says its numbers once. */
export function BarChart({ bars, max, goal, summary }: { bars: Bar[]; max: number; goal?: number; summary: string }) {
  const top = Math.max(1, max);
  const showValues = bars.length <= 8;
  return (
    <div role="img" aria-label={summary} className="flex flex-col gap-1.5">
      <div aria-hidden="true" className="relative h-[184px] pt-5">
        <div className="relative size-full">
          {goal !== undefined && goal > 0 && goal <= top && (
            <div className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-muted/60" style={{ bottom: `${(goal / top) * 100}%` }}>
              <span className="absolute -top-4 right-0 text-[11px] text-muted">mục tiêu</span>
            </div>
          )}
          <div className="absolute inset-0 flex items-end gap-1 sm:gap-1.5">
            {bars.map((b) => (
              <div key={b.key} title={b.future ? undefined : `${b.label ? `${b.label}: ` : ""}${b.text}`} className="flex h-full min-w-0 flex-1 items-end justify-center">
                <i
                  className={cn("relative block w-full max-w-10 rounded-t-[6px]", b.future ? "bg-transparent" : b.value > 0 ? "bg-(--lr-accent)" : "bg-track", b.selected && "outline-2 outline-offset-2 outline-(--lr-accent)")}
                  style={{ height: b.future ? 0 : b.value > 0 ? `${Math.max(3, (b.value / top) * 100)}%` : "3px" }}
                >
                  {showValues && b.value > 0 && !b.future && <span className="absolute -top-[18px] left-1/2 -translate-x-1/2 text-[11px] leading-4 font-bold text-muted tabular-nums not-italic">{Math.round(b.value)}</span>}
                </i>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div aria-hidden="true" className="flex gap-1 sm:gap-1.5">
        {bars.map((b) => (
          <span key={b.key} className={cn("min-w-0 flex-1 text-center text-[11px] leading-4 text-muted", b.selected && "font-extrabold text-ink")}>
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}

const TONE_COLOR: Record<Segment["tone"], string> = { good: "var(--lr-accent)", mid: "var(--star)", bad: "var(--dot-overdue)", plain: "var(--track)" };
const R = 52;
const C = 2 * Math.PI * R;

/** A ring split into the segments, with the main number in the middle and a legend beside it. Nothing to split = an empty ring. */
export function Donut({ segments, big, small, empty, label }: { segments: Segment[]; big: string; small: string; empty: string; label: string }) {
  const total = segments.reduce((n, s) => n + s.value, 0);
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
      <div className="relative grid size-[156px] shrink-0 place-items-center" role="img" aria-label={total === 0 ? `${label}: ${empty}` : `${label}: ${segments.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
        <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r={R} fill="none" strokeWidth="14" style={{ stroke: "var(--track)" }} />
          {total > 0 &&
            segments
              .filter((s) => s.value > 0 && s.tone !== "plain")
              .map((s) => {
                const len = (s.value / total) * C;
                const el = <circle key={s.id} cx="60" cy="60" r={R} fill="none" strokeWidth="14" strokeDasharray={`${Math.max(0, len - (segments.filter((x) => x.value > 0).length > 1 ? 1.5 : 0))} ${C}`} strokeDashoffset={-acc} style={{ stroke: TONE_COLOR[s.tone] }} />;
                acc += len;
                return el;
              })}
        </svg>
        <div className="relative px-4 text-center">
          {total === 0 ? (
            <span className="text-[13px] text-muted">{empty}</span>
          ) : (
            <>
              <div className={cn("leading-tight font-extrabold tabular-nums", big.length > 6 ? "text-[19px]" : "text-[26px]")}>{big}</div>
              <div className="mt-1 text-xs text-muted">{small}</div>
            </>
          )}
        </div>
      </div>
      <ul className="m-0 flex min-w-[150px] list-none flex-col gap-2 p-0 text-[14px]">
        {segments.map((s) => (
          <li key={s.id} className="flex items-center gap-2.5">
            <span aria-hidden="true" className="size-3 shrink-0 rounded-[4px]" style={{ background: TONE_COLOR[s.tone] }} />
            <span className="flex-1 text-muted">{s.label}</span>
            <span className="font-extrabold tabular-nums">{s.value}</span>
            <span className="w-10 text-right text-xs text-muted tabular-nums">{total > 0 ? `${Math.round((s.value / total) * 100)}%` : ""}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
