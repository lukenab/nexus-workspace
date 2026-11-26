"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { ALL_SUBJECTS, LEARN_COPY } from "@/config/learn";
import { ICONS } from "@/config/icons";
import { SUBJECT_COPY, SUBJECT_NAME_MAX } from "@/config/subjects";
import type { Subject } from "@/types/subjects";

type Props = {
  /** The subjects that are not archived. */
  subjects: Subject[];
  /** A subject id, or ALL_SUBJECTS. */
  value: string;
  onChange: (subjectId: string) => void;
  /** "+ Môn mới": creates the subject; true when it was made (the list then closes), false keeps the name field open. */
  onCreate: (name: string) => boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const dotStyle = (color: string) => ({ "--hc": color }) as CSSProperties;

/**
 * The subject filter: a rounded dropdown (not a native select). The page draws a transparent overlay behind it, inside the
 * panel, so a click anywhere else closes it. Arrow keys, Home/End, Enter/Space and Esc work; focus goes back to the button.
 * Under the options a line, then "+ Môn mới" which turns into a name field (Enter creates, Esc backs out, the list stays open).
 */
export function SubjectSelect({ subjects, value, onChange, onCreate, open, onOpenChange }: Props) {
  const id = useId();
  const labelId = `${id}-label`;
  const buttonId = `${id}-button`;
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const options = [ALL_SUBJECTS, ...subjects.map((s) => s.id)];
  const current = subjects.find((s) => s.id === value);

  useEffect(() => {
    if (!open) return;
    const items = pop.current?.querySelectorAll<HTMLElement>('[role="option"]');
    items?.[Math.max(0, options.indexOf(value))]?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus only when it opens
  }, [open]);

  // A press anywhere outside the panel (the overlay covers the inside of it) closes the list too.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest(".lr-panel")) onOpenChange(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, onOpenChange]);

  const close = (refocus: boolean) => {
    onOpenChange(false);
    if (refocus) button.current?.focus();
  };
  const pick = (subjectId: string) => {
    onChange(subjectId);
    close(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.target instanceof HTMLInputElement) return; // the name field handles its own keys
    const items = [...(pop.current?.querySelectorAll<HTMLElement>('[role="option"], [data-nav]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      e.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
    else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "Tab") close(false);
    else if ((e.key === "Enter" || e.key === " ") && at >= 0 && at < options.length) {
      e.preventDefault();
      pick(options[at]);
    }
  };

  const label = current ? current.name : LEARN_COPY.allSubjects;

  return (
    <div className="lr-subj flex items-center gap-1">
      <span id={labelId} className="lr-label">
        {LEARN_COPY.subject}
      </span>
      <button
        ref={button}
        id={buttonId}
        type="button"
        className="lr-subj-btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${buttonId}`}
        onClick={() => onOpenChange(!open)}
      >
        {current && <span aria-hidden="true" className="lr-dot" style={dotStyle(current.color)} />}
        <span className="min-w-0 truncate">{label}</span>
        <Icon d={ICONS.chevron} size={16} strokeWidth={2.2} className="shrink-0" />
      </button>
      {open && (
        <div ref={pop} className="lr-pop" onKeyDown={onKeyDown}>
          <div role="listbox" aria-labelledby={labelId} className="flex flex-col gap-0.5">
            {options.map((optionId) => {
              const subject = subjects.find((s) => s.id === optionId);
              const selected = optionId === value;
              return (
                <div key={optionId} role="option" tabIndex={-1} aria-selected={selected} className="lr-opt" onClick={() => pick(optionId)}>
                  <span aria-hidden="true" className="lr-dot" style={subject ? dotStyle(subject.color) : undefined} />
                  <span className="min-w-0 flex-1 truncate">{subject ? subject.name : LEARN_COPY.allSubjects}</span>
                  {selected && <Icon d={ICONS.check} size={16} strokeWidth={2.4} className="shrink-0" />}
                </div>
              );
            })}
          </div>
          <NewSubject onCreate={(name) => (onCreate(name) ? (close(true), true) : false)} />
        </div>
      )}
    </div>
  );
}

/** "+ Môn mới" under the options: a ghost button that turns into a name field (Enter creates, Esc backs out). */
function NewSubject({ onCreate }: { onCreate: (name: string) => boolean }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  return (
    <div className="lr-pop-foot">
      {adding ? (
        <form
          noValidate
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            onCreate(draft);
          }}
        >
          <input
            autoFocus
            value={draft}
            maxLength={SUBJECT_NAME_MAX}
            placeholder={SUBJECT_COPY.namePlaceholder}
            aria-label={SUBJECT_COPY.newName}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Escape") return;
              // Back to the list; the next Esc closes it.
              e.preventDefault();
              e.stopPropagation();
              setAdding(false);
              setDraft("");
            }}
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-card-line bg-card px-3 text-sm font-semibold text-ink"
          />
          <button type="submit" className="lr-ghost">
            {SUBJECT_COPY.create}
          </button>
        </form>
      ) : (
        <button type="button" data-nav="" className="lr-ghost w-full !justify-start" onClick={() => setAdding(true)}>
          {SUBJECT_COPY.newInMenu}
        </button>
      )}
    </div>
  );
}
