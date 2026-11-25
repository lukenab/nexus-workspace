"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePlan } from "@/stores/plan-store";
import type { PlanTask } from "@/types/nexus";

/** Tallest the editing box grows (about 9 lines) before it scrolls inside. */
const MAX_HEIGHT_PX = 220;
/** Height of the idle one-line button: the panel is lifted by this much to sit over it. */
const IDLE_HEIGHT_PX = 36;

type Props = {
  task: PlanTask;
  /** Called with true while the editor is open, so the table can keep rows still. */
  onEditingChange?: (editing: boolean) => void;
};

/**
 * Description of a task (the `note` field, "Mô tả" in the UI), edited in place. Idle it is one line
 * (cut with "…", full text in `title`). Clicking opens a floating panel over the cell: it is wider than
 * the column and grows downward, so long text is visible without making the row taller.
 * Enter saves, Shift+Enter adds a line, Esc cancels, clicking outside saves. Nothing is saved when the text did not change.
 */
export function NoteCell({ task, onEditingChange }: Props) {
  const updateTask = usePlan((s) => s.updateTask);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const area = useRef<HTMLTextAreaElement | null>(null);
  /** Set when leaving by Esc/Enter, so a later dismiss event does not save a second time. */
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
  };

  // Stable ref: focuses with the caret at the end once, when the panel mounts (not on every keystroke).
  const attach = useCallback((el: HTMLTextAreaElement | null) => {
    area.current = el;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  // Grow with the text up to MAX_HEIGHT_PX; a scrollbar only appears past that.
  useEffect(() => {
    const el = area.current;
    if (!editing || !el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
    el.style.overflowY = el.scrollHeight > MAX_HEIGHT_PX ? "auto" : "hidden";
  }, [editing, draft]);

  return (
    <Popover open={editing} onOpenChange={(next) => (next ? start() : finish(true))}>
      <PopoverTrigger
        aria-haspopup="dialog"
        aria-label={task.note ? `${label}: ${task.note}. Bấm để sửa` : `${label}: trống. Bấm để thêm`}
        title={task.note || undefined}
        className="group/note relative -mx-1.5 block min-h-9 w-full min-w-0 cursor-text truncate rounded-lg border-0 bg-transparent px-1.5 py-0 text-left text-sm text-muted before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-[''] hover:bg-track/50"
      >
        {task.note || (
          <span className="opacity-0 transition-opacity group-hover:opacity-70 group-focus-visible/note:opacity-70 motion-reduce:transition-none">
            Thêm mô tả…
          </span>
        )}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={-IDLE_HEIGHT_PX}
        initialFocus={false}
        aria-label={label}
        className="w-[max(var(--anchor-width),420px)] max-w-[calc(100vw-24px)] rounded-xl p-1.5 shadow-[0_2px_8px_rgba(0,0,0,.08)]"
      >
        <textarea
          ref={attach}
          rows={1}
          value={draft}
          aria-label={label}
          placeholder="Thêm mô tả…"
          onChange={(e) => setDraft(e.target.value)}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            // Keys here never reach the row (it would open the detail dialog) or close the panel by themselves.
            e.stopPropagation();
            if (e.key === "Escape") {
              e.preventDefault();
              finish(false);
            } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              finish(true);
            }
          }}
          className="nx-scroll block w-full resize-none rounded-lg border-0 bg-transparent px-1.5 py-1.5 text-sm leading-5 text-ink placeholder:text-muted focus-visible:outline-none"
        />
      </PopoverContent>
    </Popover>
  );
}
