"use client";

import { Icon } from "@/components/icon";
import { Flame } from "@/components/streak-flame";
import { Button } from "@/components/ui/button";
import { PopoverContent } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { useStreakView } from "@/hooks/use-streak-view";
import type { WeekCellKind } from "@/lib/streak";
import { cn } from "@/lib/utils";
import { useStreak } from "@/stores/streak-store";

const KIND_LABEL: Record<WeekCellKind, string> = {
  done: "đã đạt",
  restored: "đã khôi phục",
  miss: "bỏ lỡ",
  today: "hôm nay, chưa đạt",
  future: "chưa tới",
  none: "không có dữ liệu",
};

/** "dd/mm" from a 'YYYY-MM-DD' key. */
const dm = (key: string) => `${key.slice(8)}/${key.slice(5, 7)}`;

/** Streak card: title, one line of status, a big faded flame, and the week. Nothing else. */
export function StreakPopoverContent({ onRestore }: { onRestore: () => void }) {
  const { count, lit, broken, cells } = useStreakView();
  const status = broken ? "Chuỗi đã đứt." : lit ? "Hôm nay đã xong." : "Hoàn thành một việc để lên chuỗi.";
  const openBreakDialog = useStreak((s) => s.openBreakDialog);

  return (
    <PopoverContent align="end" aria-label="Chuỗi ngày" className="w-[340px] max-w-[calc(100vw-16px)] gap-3.5 rounded-[18px] p-4">
      <div data-streak={lit ? "on" : "off"} className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="text-2xl leading-7 font-extrabold tracking-[-0.01em]">Chuỗi {count} ngày</div>
          <div className="text-[15px] leading-5 text-muted">{status}</div>
        </div>
        <Flame size={64} className="opacity-40" />
      </div>

      <div className="grid grid-cols-7 gap-1 rounded-2xl bg-(--streak-week-bg) px-2 pt-3 pb-3.5">
        {cells.map((c) => {
          const filled = c.kind === "done" || c.kind === "restored";
          return (
            <div key={c.key} className="flex flex-col items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("text-xs leading-[14px] font-extrabold", c.isToday ? "text-(--streak-on)" : "text-muted")}
              >
                {c.letter}
              </span>
              <span
                role="img"
                aria-label={`${c.letter} ${dm(c.key)}: ${KIND_LABEL[c.kind]}`}
                className={cn(
                  "grid size-[30px] place-items-center rounded-full",
                  c.kind === "done" ? "bg-(--streak-on)" : c.kind === "restored" ? "bg-(--streak-restored)" : "bg-(--streak-dim)",
                )}
              >
                {filled && <Icon d={ICONS.check} size={16} strokeWidth={3} className="text-white" />}
              </span>
            </div>
          );
        })}
      </div>

      {broken && (
        <Button
          variant="primary"
          onClick={() => {
            openBreakDialog();
            onRestore();
          }}
          className="text-sm"
        >
          Khôi phục
        </Button>
      )}
    </PopoverContent>
  );
}
