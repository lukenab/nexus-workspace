"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

/** Tallest the box grows (about 6 lines) before it scrolls inside the cell. */
const MAX_HEIGHT_PX = 132;

type Props = {
  task: PlanTask;
  /** Called with true while the textarea is open, so the table can keep rows still. */
  onEditingChange?: (editing: boolean) => void;
};

/**
 * Description of a task (the `note` field, "Mô tả" in the UI), edited in place. One line when idle (cut with "…", full text in `title`);
 * click turns it into a self-growing textarea. Enter saves, Shift+Enter adds a line,
 * Esc cancels, clicking outside saves. Nothing is saved when the text did not change.
 */
export function NoteCell({ task, onEditingChange }: Props) {
  const updateTask = usePlan((s) => s.updateTask);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const area = useRef<HTMLTextAreaElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  /** Set when leaving by Esc/Enter, so the blur that follows does not save a second time. */
  const done = useRef(false);
  const label = `Mô tả của ${task.title || "việc"}`;

  const start = () => {
    done.current = false;
    setDraft(task.note);
    setEditing(true);
    onEditingChange?.(true);
  };

  const finish = (save: boolean) => {
    if (done.current) return;
    done.current = true;
    const next = draft.trim();
    if (save && next !== task.note) updateTask(task.id, { note: next });
    setEditing(false);
    onEditingChange?.(false);
    // The button comes back on the next render; focus it then.
    requestAnimationFrame(() => button.current?.focus());
  };

  // Focus with the caret at the end when the box opens.
  useEffect(() => {
    const el = area.current;
    if (!editing || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [editing]);

  // Grow with the text, up to MAX_HEIGHT_PX, then scroll.
  useEffect(() => {
    const el = area.current;
    if (!editing || !el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
    // A scrollbar (with its arrow buttons) only appears once the text is taller than the cap.
    el.style.overflowY = el.scrollHeight > MAX_HEIGHT_PX ? "auto" : "hidden";
  }, [editing, draft]);

  if (editing) {
    return (
      <textarea
        ref={area}
        rows={1}
        value={draft}
        aria-label={label}
        onChange={(e) => setDraft(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // Keys here never reach the row (it would open the detail dialog).
          e.stopPropagation();
          if (e.key === "Escape") {
            e.preventDefault();
            finish(false);
          } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            finish(true);
          }
        }}
        onBlur={() => finish(true)}
        className="nx-scroll -mx-1.5 block max-h-[132px] w-[calc(100%+12px)] resize-none rounded-lg border-0 bg-track px-1.5 py-1.5 text-sm leading-5 text-ink focus-visible:outline-none"
      />
    );
  }

  return (
    <button
      ref={button}
      type="button"
      aria-label={task.note ? `${label}: ${task.note}. Bấm để sửa` : `${label}: trống. Bấm để thêm`}
      title={task.note || undefined}
      onClick={(e) => {
        e.stopPropagation();
        start();
      }}
      className={cn(
        "group/note relative -mx-1.5 block min-h-9 w-full min-w-0 cursor-text truncate rounded-lg border-0 bg-transparent px-1.5 py-0 text-left text-sm text-muted hover:bg-track",
        "before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']",
      )}
    >
      {task.note || (
        <span className="opacity-0 transition-opacity group-hover:opacity-70 group-focus-visible/note:opacity-70 motion-reduce:transition-none">
          Thêm mô tả…
        </span>
      )}
    </button>
  );
}
