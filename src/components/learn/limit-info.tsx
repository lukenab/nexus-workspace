"use client";

import { useRouter } from "next/navigation";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LEARN_COPY } from "@/config/learn";
import type { DayLimits } from "@/lib/learn";
import { useUi } from "@/stores/ui-store";

/**
 * A small round "i" next to the number of Ôn tập, there only when some of what is due waits for the next days. It opens a note with the limits of the day, how many items wait,
 * and "Đổi giới hạn" (Cài đặt → Học tập). The glyph is drawn as filled shapes (a dot and a bar), not as a stroke, so it stays sharp at any pixel density.
 */
export function LimitInfo({ limits, waiting }: { limits: DayLimits; waiting: number }) {
  const router = useRouter();
  const copy = LEARN_COPY.limitInfo;
  return (
    <Popover>
      <PopoverTrigger aria-label={copy.label} className="group -my-2.5 -ml-0.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0">
        <span className="grid size-7 place-items-center rounded-full border border-card-line bg-card text-muted transition-colors group-hover:bg-hover group-hover:text-ink group-data-popup-open:bg-hover group-data-popup-open:text-ink">
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false" fill="currentColor">
            <circle cx="7" cy="3.2" r="1.15" />
            <rect x="6.05" y="5.5" width="1.9" height="5.7" rx="0.95" />
          </svg>
        </span>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} arrow className="w-[min(280px,calc(100vw-32px))] gap-0 p-3.5">
        <div className="text-sm font-bold">{copy.title}</div>
        <dl className="m-0 mt-2.5 flex flex-col gap-1.5 text-sm">
          {[
            [copy.newRow, copy.perDay(limits.newPerDay)],
            [copy.reviewRow, copy.perDay(limits.reviewPerDay)],
          ].map(([term, value]) => (
            <div key={term} className="flex items-baseline justify-between gap-4">
              <dt className="text-muted">{term}</dt>
              <dd className="m-0 font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="m-0 mt-3 border-t border-card-line pt-3 text-sm font-semibold">{copy.waiting(waiting)}</p>
        <button
          type="button"
          className="lr-ghost -mx-3 mt-1 -mb-1.5 self-start"
          onClick={() => {
            useUi.getState().setSettingsTab("learn");
            router.push("/settings");
          }}
        >
          {copy.change}
        </button>
      </PopoverContent>
    </Popover>
  );
}
