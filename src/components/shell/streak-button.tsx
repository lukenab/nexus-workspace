"use client";

import { useState } from "react";
import { StreakPopoverContent } from "@/components/shell/streak-popover";
import { Flame } from "@/components/streak-flame";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { useStreakView } from "@/hooks/use-streak-view";

/**
 * Top-bar streak: just a filled flame with the day count tucked against its lower right
 * (no border, no background). Lit orange once today counted, otherwise a dim gray flame.
 * Opens the streak popover.
 */
export function StreakButton() {
  const { ready, count, lit, broken } = useStreakView();
  const [open, setOpen] = useState(false);

  // Keeps the bar from shifting when the saved streak arrives.
  if (!ready) return <span aria-hidden="true" className="size-11" />;

  const state = broken ? "chuỗi đã đứt, cần khôi phục" : lit ? "hôm nay đã lên chuỗi" : "hôm nay chưa lên chuỗi";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        data-streak={lit ? "on" : "off"}
        aria-haspopup="dialog"
        aria-label={`Chuỗi ${count} ngày, ${state}. Mở chi tiết`}
        className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 hover:bg-(--streak-hover) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6f78]"
      >
        <Flame size={28} className="opacity-(--flame-op)" />
        {/* Plain text, no background; the thin outline in the bar's color keeps it readable over the flame. */}
        <span
          aria-hidden="true"
          className="absolute bottom-[5px] left-[23px] text-xs leading-3 font-extrabold text-(--flame-num) tabular-nums [-webkit-text-stroke:3px_var(--streak-halo)] [paint-order:stroke_fill]"
        >
          {count}
        </span>
      </PopoverTrigger>
      <StreakPopoverContent onRestore={() => setOpen(false)} />
    </Popover>
  );
}
