"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { SUBJECT_COPY, SUBJECT_NAME_MAX } from "@/config/subjects";
import type { SubjectResult } from "@/stores/subjects-store";
import type { Subject } from "@/types/subjects";

type Props = {
  label: string;
  /** The subject's id, or null for "Không có môn". */
  value: string | null;
  /** The subjects that can be chosen (the ones not archived, and the deck's own when it is archived). */
  subjects: Subject[];
  onChange: (subjectId: string | null) => void;
  /** Makes a subject from a name (the rules are the store's); the new one is chosen at once. */
  onCreate: (name: string) => SubjectResult;
};

const dotStyle = (color: string) => ({ background: color }) as CSSProperties;

/**
 * The subject of a deck, in place of the browser's own <select>: a field that opens Nexus's rounded list (a colored dot for each subject, a
 * tick on the current one) with "+ Môn mới" under it, which turns into a name field: Enter makes the subject and chooses it, so a deck
 * can be given a subject that does not exist yet without leaving the window. Arrow keys, Home/End, Esc work.
 */
export function SubjectField({ label, value, subjects, onChange, onCreate }: Props) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const popup = useRef<HTMLDivElement>(null);
  const current = subjects.find((s) => s.id === value);

  const reset = () => {
    setAdding(false);
    setDraft("");
    setError(null);
  };
  const pick = (id: string | null) => {
    onChange(id);
    setOpen(false);
  };
  const submit = () => {
    const made = onCreate(draft);
    if (!made.ok) {
      setError(made.error);
      return;
    }
    onChange(made.subject.id);
    reset();
    setOpen(false);
  };
  const onKeys = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target instanceof HTMLInputElement || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-nav]")];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    e.preventDefault();
    items[to]?.focus();
  };

  const rows: { id: string | null; name: string; color?: string }[] = [{ id: null, name: SUBJECT_COPY.noSubject }, ...subjects.map((s) => ({ id: s.id, name: s.archivedAt ? `${s.name} ${SUBJECT_COPY.archivedTag}` : s.name, color: s.color }))];

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <PopoverTrigger
        aria-haspopup="listbox"
        aria-label={`${label}: ${current?.name ?? SUBJECT_COPY.noSubject}`}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-card-line bg-card px-3 text-left text-sm font-semibold text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <span className="flex min-w-0 items-center gap-2">
          {current && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={dotStyle(current.color)} />}
          <span className="truncate">{current?.name ?? SUBJECT_COPY.noSubject}</span>
        </span>
        <Icon d={ICONS.chevron} size={16} strokeWidth={2.2} className="shrink-0 text-muted" />
      </PopoverTrigger>
      <PopoverContent
        ref={popup}
        aria-label={label}
        className="max-h-[min(360px,55dvh)] w-[max(240px,var(--anchor-width))] gap-0.5 overflow-y-auto p-1.5"
        initialFocus={() => popup.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? true}
        onKeyDown={onKeys}
      >
        <div role="listbox" aria-label={label} className="flex flex-col gap-0.5">
          {rows.map((r) => {
            const selected = r.id === (current?.id ?? null);
            return (
              <button
                key={r.id ?? "none"}
                type="button"
                role="option"
                aria-selected={selected}
                data-nav=""
                onClick={() => pick(r.id)}
                className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-[10px] border-0 bg-transparent px-3 text-left text-sm font-semibold text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none"
              >
                <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-track" style={r.color ? dotStyle(r.color) : undefined} />
                <span className="min-w-0 flex-1 truncate">{r.name}</span>
                {selected && <Icon d={ICONS.check} size={14} strokeWidth={2.4} className="shrink-0" />}
              </button>
            );
          })}
        </div>
        <div className="mt-1 border-t border-card-line pt-1.5">
          {adding ? (
            <div className="flex flex-col gap-1 px-1">
              <input
                autoFocus
                value={draft}
                maxLength={SUBJECT_NAME_MAX}
                placeholder={SUBJECT_COPY.namePlaceholder}
                aria-label={SUBJECT_COPY.newName}
                aria-invalid={error ? true : undefined}
                onChange={(e) => {
                  setDraft(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submit();
                  } else if (e.key === "Escape") {
                    // back to the list; the next Esc closes it
                    e.preventDefault();
                    e.stopPropagation();
                    reset();
                  }
                }}
                className="min-h-10 w-full rounded-xl border-2 border-focus bg-card px-3 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-muted aria-invalid:border-danger"
              />
              {error ? (
                <p role="alert" className="m-0 px-1 text-xs font-semibold text-danger">
                  {error}
                </p>
              ) : (
                <p className="m-0 px-1 text-xs text-muted">{SUBJECT_COPY.addHint}</p>
              )}
            </div>
          ) : (
            <button
              type="button"
              data-nav=""
              onClick={() => setAdding(true)}
              className="flex min-h-10 w-full cursor-pointer items-center rounded-[10px] border-0 bg-transparent px-3 text-left text-sm font-bold text-accent hover:bg-track focus-visible:bg-track focus-visible:outline-none"
            >
              {SUBJECT_COPY.newInMenu}
            </button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
