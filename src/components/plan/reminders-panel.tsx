"use client";

import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { TASK_GROUPS } from "@/config/options";
import { useTasks } from "@/stores/tasks-store";
import type { Task } from "@/types/nexus";

export function RemindersPanel() {
  const tasks = useTasks((s) => s.tasks);

  return (
    <section
      aria-labelledby="nx-h-rem"
      className="glass flex max-h-[calc(100dvh-170px)] max-w-[480px] min-w-0 flex-[1_1_340px] flex-col px-3 pt-[18px] pb-3 compact:max-h-none"
    >
      <h2 id="nx-h-rem" className="m-0 mb-1.5 px-2.5 text-xl font-extrabold">
        Nhắc việc
      </h2>
      <ul className="nx-scroll m-0 min-h-0 flex-auto list-none overflow-y-auto p-0 pr-1 compact:overflow-visible">
        {TASK_GROUPS.map((group) => {
          const items = tasks.filter((t) => t.g === group.k);
          return [
            <li key={`h-${group.k}`} className="flex items-center gap-2 px-2.5 pt-3 pb-1 text-[13px] font-bold">
              <span aria-hidden="true" data-dot={group.k} className="size-2.5 rounded-full" />
              <span>{group.t}</span>
              <span className="font-semibold text-muted">{items.length}</span>
            </li>,
            ...items.map((task) => <TaskRow key={task.id} task={task} />),
          ];
        })}
      </ul>
    </section>
  );
}

function TaskRow({ task }: { task: Task }) {
  const toggleDone = useTasks((s) => s.toggleDone);
  const toggleStar = useTasks((s) => s.toggleStar);

  return (
    <li
      data-done={task.done}
      data-star={task.star}
      className="group flex items-center gap-0.5 rounded-nav px-1 py-0.5 hover:bg-hover"
    >
      <button
        type="button"
        onClick={() => toggleDone(task.id)}
        aria-pressed={task.done}
        aria-label={`${task.done ? "Bỏ hoàn thành" : "Hoàn thành"}: ${task.title}`}
        className="grid size-11 shrink-0 place-items-center border-0 bg-transparent p-0"
      >
        <span className="grid size-[22px] place-items-center rounded-full border-2 border-soft group-data-[done=true]:border-accent group-data-[done=true]:bg-accent">
          <Icon
            d={ICONS.check}
            size={12}
            strokeWidth={3.5}
            className="text-white opacity-0 group-data-[done=true]:opacity-100"
          />
        </span>
      </button>
      <div className="min-w-0 flex-auto group-data-[done=true]:opacity-60">
        <div className="text-sm leading-[1.35] font-semibold group-data-[done=true]:line-through">{task.title}</div>
        <div className="text-xs text-muted">{task.when}</div>
      </div>
      <button
        type="button"
        onClick={() => toggleStar(task.id)}
        aria-pressed={task.star}
        aria-label={`${task.star ? "Bỏ đánh dấu quan trọng" : "Đánh dấu quan trọng"}: ${task.title}`}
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
