"use client";

import Link from "next/link";
import { LiveDate } from "@/components/live-date";
import { CourseBadge } from "@/components/plan-table/course-badge";
import { OpenHint, openTitle } from "@/components/plan-table/open-hint";
import { SubProgressChip } from "@/components/plan-table/sub-progress-chip";
import { buttonVariants } from "@/components/ui/button";
import { statusOf } from "@/lib/plan-options";
import { usePlanOptions } from "@/stores/plan-options-store";
import { isLate } from "@/lib/plan-date";
import { cn } from "@/lib/utils";
import type { useTodayView } from "@/hooks/use-today-view";

type Props = { view: ReturnType<typeof useTodayView>; onOpen: (id: string) => void };

/** "Dòng thời gian hôm nay": today's tasks by time. Each card opens the task. */
export function TimelinePanel({ view, onOpen }: Props) {
  const { now, groups } = view;
  const customStatuses = usePlanOptions((s) => s.status);
  const today = groups?.today ?? [];

  return (
    <section aria-labelledby="nx-h-tl" className="glass px-[22px] pt-[18px] pb-[22px]">
      <div className="mb-3 flex items-baseline gap-3">
        <LiveDate format="day" className="text-[44px] leading-none font-extrabold tracking-[-0.03em]" />
        <h2 id="nx-h-tl" className="m-0 text-xl font-extrabold">
          Dòng thời gian hôm nay
        </h2>
      </div>
      <ol className="nx-scroll m-0 flex max-h-[calc(100dvh-470px)] min-h-40 list-none flex-col gap-2.5 overflow-y-auto p-0 pr-1 compact:max-h-none compact:overflow-visible">
        {now && today.length === 0 && (
          <li className="flex flex-col items-start gap-3 py-3">
            <p className="m-0 text-sm text-muted">Hôm nay chưa có việc.</p>
            <Link href="/plan" className={cn(buttonVariants({ variant: "secondary" }), "px-4 no-underline")}>
              Mở Kế hoạch
            </Link>
          </li>
        )}
        {now &&
          today.map((t) => {
            const done = t.status === "done";
            const late = isLate(t, now);
            return (
              <li key={t.id} data-done={done} className="group flex items-start gap-3.5">
                <span
                  className={cn(
                    "shrink-0 basis-[52px] pt-3 text-sm font-bold tabular-nums",
                    late && "text-late",
                  )}
                >
                  {t.time || "Cả ngày"}
                </span>
                <button
                  type="button"
                  onClick={() => onOpen(t.id)}
                  aria-haspopup="dialog"
                  title={openTitle(t.title || "Chưa đặt tên")}
                  className="group/open block min-w-0 flex-auto cursor-pointer rounded-card border border-card-line bg-card px-4 py-3 text-left text-ink transition-colors duration-200 hover:bg-hover motion-reduce:transition-none group-data-[done=true]:opacity-65"
                >
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-auto text-[15px] leading-[1.35] font-bold group-data-[done=true]:line-through">
                      {t.title || "Chưa đặt tên"}
                    </span>
                    <OpenHint />
                  </span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-2">
                    <CourseBadge subjectId={t.subjectId} />
                    <span className="text-[13px] text-muted">{statusOf(t, customStatuses).name}</span>
                    <SubProgressChip subs={t.subs} />
                  </span>
                </button>
              </li>
            );
          })}
      </ol>
    </section>
  );
}
