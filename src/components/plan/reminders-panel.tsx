"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { buttonVariants } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { TASK_GROUPS } from "@/config/options";
import { PLAN_ICONS } from "@/config/plan";
import { formatWhen, isLate } from "@/lib/plan-date";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import type { useTodayView } from "@/hooks/use-today-view";
import type { PlanTask, TaskGroup } from "@/types/nexus";

type Props = { view: ReturnType<typeof useTodayView>; onOpen: (id: string) => void };

/** "Nhắc việc": the plan's tasks due before, on and soon after today. Tick, star, or open one. */
export function RemindersPanel({ view, onOpen }: Props) {
  const { now, groups } = view;
  const empty = groups !== null && groups.over.length + groups.today.length + groups.soon.length === 0;

  return (
    <section
      aria-labelledby="nx-h-rem"
      className="glass flex max-h-[calc(100dvh-170px)] max-w-[480px] min-w-0 flex-[1_1_340px] flex-col px-3 pt-[18px] pb-3 compact:max-h-none"
    >
      <h2 id="nx-h-rem" className="m-0 mb-1.5 px-2.5 text-xl font-extrabold">
        Nhắc việc
      </h2>
      {empty && (
        <div className="flex flex-col items-start gap-3 px-2.5 py-3">
          <p className="m-0 text-sm text-muted">Chưa có việc nào cần làm. Việc mới được thêm ở Kế hoạch.</p>
          <Link href="/plan" className={cn(buttonVariants({ variant: "secondary" }), "px-4 no-underline")}>
            Mở Kế hoạch
          </Link>
        </div>
      )}
      <ul className="nx-scroll m-0 min-h-0 flex-auto list-none overflow-y-auto p-0 pr-1 compact:overflow-visible">
        {now &&
          groups &&
          TASK_GROUPS.map((group) => {
            const items = groups[group.k];
            // "Hôm nay" is always listed; the other groups only when they have something.
            if (items.length === 0 && group.k !== "today") return null;
            return [
              <li key={`h-${group.k}`} className="flex items-center gap-2 px-2.5 pt-3 pb-1 text-[13px] font-bold">
                <span aria-hidden="true" data-dot={group.k} className="size-2.5 rounded-full" />
                <span>{group.t}</span>
                <span className="font-semibold text-muted">{items.length}</span>
              </li>,
              ...(items.length === 0 && !empty
                ? [
                    <li key="none-today" className="px-2.5 py-1.5 text-[13px] text-muted">
                      Hôm nay chưa có việc.
                    </li>,
                  ]
                : []),
              ...items.map((task) => <TaskRow key={task.id} task={task} group={group.k} now={now} onOpen={onOpen} />),
            ];
          })}
      </ul>
    </section>
  );
}

function TaskRow({ task, group, now, onOpen }: { task: PlanTask; group: TaskGroup; now: Date; onOpen: (id: string) => void }) {
  const toggleDone = usePlan((s) => s.toggleDone);
  const toggleStar = usePlan((s) => s.toggleStar);
  const done = task.status === "done";
  const late = isLate(task, now);
  const title = task.title || "Chưa đặt tên";
  // Today lists only the time; the other groups say which day.
  const when = group === "today" ? task.time || "Cả ngày" : formatWhen(task, now);

  return (
    <li
      data-done={done}
      data-star={task.star}
      data-status={task.status}
      className="group flex items-center gap-0.5 rounded-nav px-1 py-0.5 hover:bg-hover"
    >
      <button
        type="button"
        onClick={() => toggleDone(task.id)}
        aria-pressed={done}
        aria-label={`${done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${title}`}
        className="grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0"
      >
        {/* Ring: empty = Chưa bắt đầu, half filled = Đang thực hiện, filled with a check = Xong. */}
        <span
          className={cn(
            "grid size-[22px] place-items-center rounded-full border-2 border-soft",
            "group-data-[status=doing]:border-accent group-data-[status=doing]:bg-[linear-gradient(90deg,var(--accent)_50%,transparent_50%)]",
            "group-data-[done=true]:border-accent group-data-[done=true]:bg-accent",
          )}
        >
          <Icon d={ICONS.check} size={12} strokeWidth={3.5} className="text-white opacity-0 group-data-[done=true]:opacity-100" />
        </span>
      </button>
      <div className="min-w-0 flex-auto group-data-[done=true]:opacity-60">
        <button
          type="button"
          onClick={() => onOpen(task.id)}
          aria-haspopup="dialog"
          className="block min-h-6 w-full truncate border-0 bg-transparent p-0 text-left text-sm leading-[1.35] font-semibold text-ink group-data-[done=true]:line-through"
        >
          {title}
          {task.status === "doing" && <span className="sr-only"> (đang thực hiện)</span>}
        </button>
        <div className={cn("flex items-center gap-1.5 text-xs", late ? "font-semibold text-late" : "text-muted")}>
          {when}
          {late && (
            <>
              <Icon d={PLAN_ICONS.alarm} size={12} strokeWidth={2} aria-hidden="true" />
              <span className="sr-only">Quá hạn</span>
            </>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => toggleStar(task.id)}
        aria-pressed={task.star}
        aria-label={`${task.star ? "Bỏ đánh dấu quan trọng" : "Đánh dấu quan trọng"}: ${title}`}
        className="grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0"
      >
        <Icon
          d={ICONS.star}
          strokeWidth={1.8}
          className="fill-none text-soft group-data-[star=true]:fill-star group-data-[star=true]:text-star-line"
        />
      </button>
    </li>
  );
}
