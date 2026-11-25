"use client";

import { useEffect, useId, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { ALL_SUBJECTS, LEARN_COPY } from "@/config/learn";
import { ICONS } from "@/config/icons";
import { subjectColor } from "@/lib/learn";

type Props = {
  subjects: string[];
  value: string;
  onChange: (subject: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const dotStyle = (color: string) => ({ "--hc": color }) as CSSProperties;

/**
 * The subject filter: a rounded dropdown (not a native select). The page draws a transparent overlay behind it, inside the
 * panel, so a click anywhere else closes it. Arrow keys, Home/End, Enter/Space and Esc work; focus goes back to the button.
 */
export function SubjectSelect({ subjects, value, onChange, open, onOpenChange }: Props) {
  const id = useId();
  const labelId = `${id}-label`;
  const buttonId = `${id}-button`;
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const options = [ALL_SUBJECTS, ...subjects];

  useEffect(() => {
    if (!open) return;
    const items = list.current?.querySelectorAll<HTMLElement>('[role="option"]');
    const at = Math.max(0, options.indexOf(value));
    items?.[at]?.focus();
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
  const pick = (subject: string) => {
    onChange(subject);
    close(true);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(list.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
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
    else if ((e.key === "Enter" || e.key === " ") && at >= 0) {
      e.preventDefault();
      pick(options[at]);
    }
  };

  const label = value === ALL_SUBJECTS ? LEARN_COPY.allSubjects : value;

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
        {value !== ALL_SUBJECTS && <span aria-hidden="true" className="lr-dot" style={dotStyle(subjectColor(value, subjects))} />}
        <span className="min-w-0 truncate">{label}</span>
        <Icon d={ICONS.chevron} size={16} strokeWidth={2.2} className="shrink-0" />
      </button>
      {open && (
        <div ref={list} role="listbox" aria-labelledby={labelId} className="lr-pop" onKeyDown={onKeyDown}>
          {options.map((subject) => {
            const selected = subject === value;
            return (
              <div key={subject} role="option" tabIndex={-1} aria-selected={selected} className="lr-opt" onClick={() => pick(subject)}>
                {subject === ALL_SUBJECTS ? (
                  <span aria-hidden="true" className="lr-dot" />
                ) : (
                  <span aria-hidden="true" className="lr-dot" style={dotStyle(subjectColor(subject, subjects))} />
                )}
                <span className="min-w-0 flex-1 truncate">{subject === ALL_SUBJECTS ? LEARN_COPY.allSubjects : subject}</span>
                {selected && <Icon d={ICONS.check} size={16} strokeWidth={2.4} className="shrink-0" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
