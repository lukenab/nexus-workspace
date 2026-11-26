"use client";

import { isLive, live } from "@/lib/archive";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode, type RefObject, useMemo } from "react";
import { Icon } from "@/components/icon";
import { TaskFooter } from "@/components/plan-table/task-footer";
import { TaskHeader } from "@/components/plan-table/task-header";
import { TaskProperties } from "@/components/plan-table/task-properties";
import { TaskSubtasks } from "@/components/plan-table/task-subtasks";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PLAN_ICONS } from "@/config/plan";
import { hrefWithParam } from "@/hooks/use-url-param";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

type Props = {
  taskId: string | null;
  now: Date | null;
  onClose: () => void;
  /** Show another task in the same dialog (after "Nhân bản việc"). */
  onSwitch?: (id: string) => void;
};

/** Longest the description box grows before it scrolls inside. */
const DESC_MAX_PX = 320;

/**
 * Task detail dialog (`?task=`). Everything saves as you type, so there is no footer:
 * title, a row of properties, description, subtasks with progress, linked notes, attachments.
 * Delete, duplicate and copy-link live in the ⋯ menu; Esc, ✕ or a click outside closes it.
 */
export function TaskDialog({ taskId, now, onClose, onSwitch }: Props) {
  const task = usePlan((s) => s.tasks.find((t) => t.id === taskId && isLive(t)));
  const titleRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog open={!!task} onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-labelledby="nx-tm-title" initialFocus={titleRef} className="w-[min(760px,calc(100%-32px))] gap-5 px-7 pt-5 pb-7">
        {task && <TaskForm key={task.id} task={task} now={now} titleRef={titleRef} onClose={onClose} onSwitch={onSwitch} />}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({
  task,
  now,
  titleRef,
  onClose,
  onSwitch,
}: {
  task: PlanTask;
  now: Date | null;
  titleRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onSwitch?: (id: string) => void;
}) {
  const router = useRouter();
  const { toggleDone, linkNote, unlinkNote } = usePlan.getState();
  const allNotes = useNotes((s) => s.notes);
  const notes = useMemo(() => live(allNotes), [allNotes]);
  const linked = task.links.map((id) => notes.find((n) => n.id === id)).filter((n) => n !== undefined);
  const linkable = notes.filter((n) => !task.links.includes(n.id));

  return (
    <div
      className="flex flex-col gap-5"
      onKeyDown={(e) => {
        // Ctrl/Cmd + Enter: finish (or reopen) the task without leaving the keyboard.
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
          e.preventDefault();
          toggleDone(task.id);
        }
      }}
    >
      <TaskHeader task={task} titleRef={titleRef} onSwitch={onSwitch} />
      <TaskProperties task={task} now={now} />

      <Section>
        <TaskDescription task={task} />
      </Section>

      <Section>
        <TaskSubtasks task={task} />
      </Section>

      <Section className="flex flex-col gap-2">
        <h3 className="m-0 flex items-center gap-1.5 text-sm font-extrabold">
          <Icon d={PLAN_ICONS.link} size={15} />
          Ghi chú liên kết
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          {linked.map((n) => (
            <span key={n.id} className="inline-flex items-center rounded-2xl border border-card-line bg-card">
              <button
                type="button"
                onClick={() => router.push(hrefWithParam("/note", "note", n.id))}
                className="min-h-9 border-0 bg-transparent pr-1 pl-3 text-[13px] font-semibold text-ink"
              >
                {n.title}
              </button>
              <button
                type="button"
                onClick={() => unlinkNote(task.id, n.id)}
                aria-label={`Bỏ liên kết ${n.title}`}
                className="grid size-9 place-items-center border-0 bg-transparent p-0 text-muted hover:text-ink"
              >
                <Icon d={PLAN_ICONS.close} size={13} />
              </button>
            </span>
          ))}
          <label htmlFor="nx-tm-link" className="sr-only">
            Liên kết ghi chú
          </label>
          <select
            id="nx-tm-link"
            value=""
            onChange={(e) => e.target.value && linkNote(task.id, e.target.value)}
            className="min-h-9 rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
          >
            <option value="">+ Liên kết ghi chú…</option>
            {linkable.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <TaskFooter task={task} onClose={onClose} />

      {/* One slim row: file upload is not built yet, so it does not get a big drop zone. */}
      <div className="flex items-center gap-2 rounded-xl border border-dashed border-card-line px-3.5 py-2.5 text-[13px] text-muted">
        <Icon d={PLAN_ICONS.clip} size={15} className="shrink-0" />
        <span>
          <strong className="font-bold text-ink">Tệp đính kèm</strong> · Kéo thả file vào đây. Bản xem trước chưa lưu file.
        </span>
      </div>
    </div>
  );
}

/** "Mô tả việc": borderless, grows with the text, saved on every keystroke (same field as the table's Mô tả). */
function TaskDescription({ task }: { task: PlanTask }) {
  const updateTask = usePlan((s) => s.updateTask);
  const ref = useRef<HTMLTextAreaElement>(null);

  // Grow with the text; a scrollbar only appears past DESC_MAX_PX.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, DESC_MAX_PX)}px`;
    el.style.overflowY = el.scrollHeight > DESC_MAX_PX ? "auto" : "hidden";
  }, [task.note]);

  return (
    <div>
      <label htmlFor="nx-tm-desc" className="mb-1.5 block text-sm font-extrabold">
        Mô tả việc
      </label>
      {/* No box and no bar: only a soft background on hover and focus marks the field. */}
      <textarea
        id="nx-tm-desc"
        ref={ref}
        rows={3}
        value={task.note}
        placeholder="Thêm mô tả…"
        onChange={(e) => updateTask(task.id, { note: e.target.value })}
        className="nx-scroll block min-h-[72px] w-full resize-none rounded-lg border-0 bg-transparent px-2.5 py-2 text-sm leading-normal text-ink placeholder:text-muted hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
      />
    </div>
  );
}

function Section({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("border-t border-card-line pt-4", className)}>{children}</div>;
}
