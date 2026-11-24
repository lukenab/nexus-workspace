"use client";

import { useShallow } from "zustand/react/shallow";
import { LiveDate } from "@/components/live-date";
import { TAG_VARS } from "@/config/options";
import { selectToday, useTasks } from "@/stores/tasks-store";

export function TimelinePanel() {
  const today = useTasks(useShallow((s) => selectToday(s.tasks)));

  return (
    <section aria-labelledby="nx-h-tl" className="glass px-[22px] pt-[18px] pb-[22px]">
      <div className="mb-3 flex items-baseline gap-3">
        <LiveDate format="day" className="text-[44px] leading-none font-extrabold tracking-[-0.03em]" />
        <h2 id="nx-h-tl" className="m-0 text-xl font-extrabold">
          Dòng thời gian hôm nay
        </h2>
      </div>
      <ol className="nx-scroll m-0 flex max-h-[calc(100dvh-470px)] min-h-40 list-none flex-col gap-2.5 overflow-y-auto p-0 pr-1 compact:max-h-none compact:overflow-visible">
        {today.length === 0 && <li className="py-3 text-sm text-muted">Chưa có việc nào hôm nay.</li>}
        {today.map((t) => (
          <li key={t.id} data-done={t.done} className="group flex items-start gap-3.5">
            <span className="shrink-0 basis-[52px] pt-3 text-sm font-bold tabular-nums">{t.when}</span>
            <div className="min-w-0 flex-auto rounded-card border border-card-line bg-card px-4 py-3 group-data-[done=true]:opacity-65">
              <div className="text-[15px] leading-[1.35] font-bold group-data-[done=true]:line-through">{t.title}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <span data-tag={TAG_VARS[t.tag]} className="rounded-[10px] px-2.5 py-0.5 text-xs font-bold">
                  {t.tag}
                </span>
                <span className="text-[13px] text-muted">{t.done ? "Đã xong" : "Chưa làm"}</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
