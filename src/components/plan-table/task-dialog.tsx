"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode, type RefObject } from "react";
import { CheckItem } from "@/components/check-item";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogCloseButton } from "@/components/ui/dialog";
import { COURSES, PLAN_ICONS, PLAN_MESSAGES, PRIORITY_LABEL, PRIORITY_ORDER, STATUS_LABEL, STATUS_ORDER } from "@/config/plan";
import { hrefWithParam } from "@/hooks/use-url-param";
import { isLate } from "@/lib/plan-date";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { Course, PlanTask } from "@/types/nexus";

type Props = { taskId: string | null; now: Date | null; onClose: () => void };

const fieldClass = "min-h-10 rounded-xl border border-card-line bg-card px-3 text-sm text-ink";

/** Task detail dialog (`?task=`): fields, subtasks, note, linked notes, attachments, delete. */
export function TaskDialog({ taskId, now, onClose }: Props) {
  const task = usePlan((s) => s.tasks.find((t) => t.id === taskId));
  const titleRef = useRef<HTMLInputElement>(null);

  return (
    <Dialog open={!!task} onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-labelledby="nx-tm-title" initialFocus={titleRef} className="gap-1.5 px-6 pt-5 pb-[22px]">
        {task && <TaskForm task={task} now={now} titleRef={titleRef} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({
  task,
  now,
  titleRef,
  onClose,
}: {
  task: PlanTask;
  now: Date | null;
  titleRef: RefObject<HTMLInputElement | null>;
  onClose: () => void;
}) {
  const router = useRouter();
  const { updateTask, removeTask, addSub, toggleSub, linkNote, unlinkNote } = usePlan.getState();
  const notes = useNotes((s) => s.notes);
  const notify = useUi((s) => s.notify);
  const [subDraft, setSubDraft] = useState("");
  const set = (patch: Partial<PlanTask>) => updateTask(task.id, patch);
  const late = now ? isLate(task, now) : false;
  const linked = task.links.map((id) => notes.find((n) => n.id === id)).filter((n) => n !== undefined);
  const linkable = notes.filter((n) => !task.links.includes(n.id));

  return (
    <>
      <div className="flex items-start gap-2.5">
        <label htmlFor="nx-tm-title" className="sr-only">
          Tên việc
        </label>
        <input
          id="nx-tm-title"
          ref={titleRef}
          value={task.title}
          placeholder="Tên việc"
          onChange={(e) => set({ title: e.target.value })}
          className="min-w-0 flex-auto border-0 border-b-2 border-transparent bg-transparent py-1 text-2xl font-extrabold text-ink focus-visible:border-focus focus-visible:outline-none"
        />
        <DialogCloseButton />
      </div>

      <FieldRow label={<label htmlFor="nx-tm-course">Môn</label>}>
        <select
          id="nx-tm-course"
          value={task.course}
          onChange={(e) => set({ course: e.target.value as Course })}
          className={fieldClass}
        >
          <option value="">Cá nhân</option>
          {COURSES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </FieldRow>

      <FieldRow label={<span id="nx-tm-st">Trạng thái</span>}>
        <div role="group" aria-labelledby="nx-tm-st" className="flex flex-wrap gap-1.5">
          {STATUS_ORDER.map((st) => (
            <Option key={st} pressed={task.status === st} onClick={() => set({ status: st })}>
              {STATUS_LABEL[st]}
            </Option>
          ))}
        </div>
      </FieldRow>

      <FieldRow label={<span id="nx-tm-pr">Ưu tiên</span>}>
        <div role="group" aria-labelledby="nx-tm-pr" className="flex flex-wrap gap-1.5">
          {PRIORITY_ORDER.map((p) => (
            <Option key={p} pressed={task.prio === p} onClick={() => set({ prio: p })}>
              {PRIORITY_LABEL[p]}
            </Option>
          ))}
        </div>
      </FieldRow>

      <FieldRow label={<span>Ngày giờ</span>}>
        <input type="date" aria-label="Ngày" value={task.date} onChange={(e) => set({ date: e.target.value })} className={fieldClass} />
        <input type="time" aria-label="Giờ" value={task.time} onChange={(e) => set({ time: e.target.value })} className={fieldClass} />
        {late && (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-late">
            <Icon d={PLAN_ICONS.alarm} size={15} />
            Quá hạn
          </span>
        )}
      </FieldRow>

      <Section>
        <h3 className="m-0 mb-1.5 text-sm font-extrabold">
          Việc con{" "}
          <span className="font-semibold text-muted">
            {task.subs.filter((s) => s.done).length}/{task.subs.length}
          </span>
        </h3>
        <ul className="m-0 list-none p-0">
          {task.subs.map((s, i) => (
            <li key={i}>
              <CheckItem checked={s.done} onToggle={() => toggleSub(task.id, i)} className="text-sm">
                {s.t}
              </CheckItem>
            </li>
          ))}
        </ul>
        <input
          placeholder="+ Thêm việc con, nhấn Enter"
          aria-label="Thêm việc con"
          value={subDraft}
          onChange={(e) => setSubDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            const v = subDraft.trim();
            if (!v) return;
            addSub(task.id, v);
            setSubDraft("");
          }}
          className={cn(fieldClass, "mt-1.5 w-full")}
        />
      </Section>

      <Section>
        <label htmlFor="nx-tm-note" className="mb-1.5 block text-sm font-extrabold">
          Ghi chú
        </label>
        <textarea
          id="nx-tm-note"
          rows={3}
          value={task.note}
          placeholder="Thêm ghi chú ngắn"
          onChange={(e) => set({ note: e.target.value })}
          className="w-full resize-y rounded-xl border border-card-line bg-card px-3 py-2.5 text-sm leading-normal text-ink"
        />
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
            className={cn(fieldClass, "min-h-9")}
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

      <Section>
        <h3 className="m-0 mb-2 flex items-center gap-1.5 text-sm font-extrabold">
          <Icon d={PLAN_ICONS.clip} size={15} />
          File đính kèm
        </h3>
        <div className="rounded-xl border-[1.5px] border-dashed border-card-line p-3.5 text-center text-[13px] text-muted">
          Kéo thả file vào đây. Bản xem trước chưa lưu file.
        </div>
      </Section>

      <div className="mt-3 flex flex-wrap justify-between gap-2">
        <Button
          variant="danger"
          size="sm"
          className="px-3.5"
          onClick={() => {
            removeTask(task.id);
            notify(PLAN_MESSAGES.deleted);
            onClose();
          }}
        >
          Xóa việc
        </Button>
        <Button variant="primary" size="sm" className="px-4" onClick={onClose}>
          Xong
        </Button>
      </div>
    </>
  );
}

function FieldRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2">
      <span className="basis-[120px] text-[13.5px] font-semibold text-muted [&>label]:cursor-default">{label}</span>
      {children}
    </div>
  );
}

function Option({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Button variant="segment" aria-pressed={pressed} onClick={onClick} className="min-h-9 rounded-[18px] px-3">
      {children}
    </Button>
  );
}

function Section({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("mt-2 border-t border-card-line pt-3", className)}>{children}</div>;
}
