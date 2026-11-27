"use client";

import { Icon } from "@/components/icon";
import { NexaPanel } from "@/components/shell/nexa-panel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NEXA_COPY, NEXA_ICON } from "@/config/nexa";
import { useNexa } from "@/hooks/use-nexa";

/**
 * Top-bar Nexa: a sparkle that opens a popover with the sum-up of today (what was finished, how long was spent focusing and learning,
 * how the day went). The sparkle carries the score of the day as a small number once there is one.
 */
export function NexaButton() {
  const summary = useNexa();
  // Keeps the bar from shifting when the saved data arrives.
  if (!summary) return <span aria-hidden="true" className="size-11" />;
  const score = summary.score;
  const label = score === null ? NEXA_COPY.button : `${NEXA_COPY.button}: ${score} trên 100`;

  return (
    <Popover>
      <PopoverTrigger
        aria-haspopup="dialog"
        aria-label={label}
        title={label}
        className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6f78]"
      >
        <Icon d={NEXA_ICON} size={20} strokeWidth={1.8} />
        {score !== null && (
          <span
            aria-hidden="true"
            className="absolute -right-0.5 -bottom-0.5 grid min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] leading-[16px] font-extrabold text-accent-ink tabular-nums"
          >
            {score}
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(380px,calc(100vw-24px))] max-h-[min(80dvh,640px)] gap-0 overflow-y-auto p-0">
        <NexaPanel summary={summary} />
      </PopoverContent>
    </Popover>
  );
}
