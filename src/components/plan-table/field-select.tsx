"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { pillClass } from "@/components/plan-table/pills";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { subjectPillStyle } from "@/components/plan-table/course-badge";
import { PRIORITY_LABEL, PRIORITY_ORDER, STATUS_LABEL, STATUS_ORDER } from "@/config/plan";
import { SUBJECT_COPY, SUBJECT_NAME_MAX } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { cn } from "@/lib/utils";
import { useSubjects } from "@/stores/subjects-store";
import type { PlanPriority, PlanStatus } from "@/types/nexus";

/** How an option is colored: one of the [data-course|status|prio] pill rules, plus optional inline variables. */
type Tone = { attr: "data-course" | "data-status" | "data-prio"; key: string; style?: CSSProperties };
type FieldOption = { value: string; label: string; tone: Tone };

/** Props every field select takes. */
type SelectUi = {
  /** Called with true while the menu is open, so the table can keep rows still. */
  onEditingChange?: (editing: boolean) => void;
  /** Always show the small arrow (the detail dialog); the table shows it on hover/focus. */
  showArrow?: boolean;
  className?: string;
};

const toneProps = (t: Tone) => ({ [t.attr]: t.key, style: t.style });

/** ArrowUp/Down/Home/End move between the menu's buttons. */
function onMenuKeys(e: KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-nav]")];
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : i + (e.key === "ArrowDown" ? 1 : -1);
  items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
}

type FieldSelectProps = SelectUi & {
  value: string;
  options: FieldOption[];
  onChange: (value: string) => void;
  /** Field name for screen readers ("Môn", "Trạng thái", "Ưu tiên"). */
  label: string;
  /** Show the colored dot inside the trigger pill (status). */
  triggerDot?: boolean;
  /** Adds the "+ Môn mới…" entry that turns the menu into a name input. */
  addNew?: { label: string; placeholder: string; onAdd: (name: string) => { ok: true; value: string } | { ok: false; error: string } };
};

/**
 * Pill that opens a listbox right under it. Pill look is unchanged; the arrow shows on hover.
 * Enter/Space (or ↑/↓) open, ↑↓ Home End move, Enter picks, Esc closes and focus returns to the pill.
 */
export function FieldSelect({
  value,
  options,
  onChange,
  label,
  triggerDot,
  addNew,
  onEditingChange,
  showArrow,
  className,
}: FieldSelectProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"list" | "new">("list");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorId = useId();
  // Scopes initial focus to THIS popup: another one may still be fading out in the DOM.
  const popupRef = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onEditingChange?.(next);
    if (!next) {
      setMode("list");
      setDraft("");
      setError(null);
    }
  };

  const pick = (v: string) => {
    onChange(v);
    changeOpen(false);
  };

  const submitNew = () => {
    const result = addNew?.onAdd(draft);
    if (!result) return;
    if (result.ok) pick(result.value);
    else setError(result.error);
  };

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-haspopup="listbox"
        aria-label={`${label}: ${current.label}. Bấm để đổi`}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            changeOpen(true);
          }
        }}
        {...toneProps(current.tone)}
        className={cn(
          pillClass,
          // before: grows the hit area to 44px tall without growing the pill.
          "group/pill relative min-h-[30px] max-w-full cursor-pointer border-0 hover:brightness-95",
          "before:absolute before:-inset-x-1 before:-inset-y-[7px] before:content-['']",
          className,
        )}
      >
        {triggerDot && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-(--pill-dot)" />}
        <span className="min-w-0 truncate">{current.label}</span>
        {/* Sits in the cell padding, so the pill keeps its width. */}
        <Icon
          d={ICONS.chevron}
          size={11}
          strokeWidth={2.5}
          className={cn(
            "pointer-events-none absolute top-1/2 left-full ml-0.5 -translate-y-1/2 text-muted transition-opacity motion-reduce:transition-none",
            showArrow || open ? "opacity-100" : "opacity-0 group-hover/pill:opacity-100 group-focus-visible/pill:opacity-100",
          )}
        />
      </PopoverTrigger>

      <PopoverContent
        ref={popupRef}
        className="min-w-[188px] gap-0.5 p-1.5"
        initialFocus={() => popupRef.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? true}
        onKeyDown={onMenuKeys}
      >
        {mode === "list" ? (
          <>
            <div role="listbox" aria-label={label} className="flex flex-col gap-0.5">
              {options.map((o) => {
                const selected = o.value === value;
                return (
                  <button
                    key={o.value || "__empty"}
                    type="button"
                    role="option"
                    data-nav=""
                    aria-selected={selected}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => pick(o.value)}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-[10px] border-0 bg-transparent px-2.5 text-left text-sm font-semibold text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none"
                  >
                    <span {...toneProps(o.tone)} aria-hidden="true" className="pill-swatch size-2.5 shrink-0 rounded-full" />
                    <span className="min-w-0 flex-auto truncate">{o.label}</span>
                    {selected && <Icon d={ICONS.check} size={15} strokeWidth={2.5} className="shrink-0 text-live" />}
                  </button>
                );
              })}
            </div>
            {addNew && (
              <button
                type="button"
                data-nav=""
                onClick={() => setMode("new")}
                className="mt-0.5 flex min-h-10 w-full items-center rounded-[10px] border-0 border-t border-card-line bg-transparent px-2.5 text-left text-sm font-semibold text-muted hover:bg-track hover:text-ink focus-visible:bg-track focus-visible:outline-none"
              >
                {addNew.label}
              </button>
            )}
          </>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              submitNew();
            }}
            className="flex flex-col gap-1.5 p-1"
          >
            <label htmlFor={`${errorId}-in`} className="sr-only">
              Tên môn mới
            </label>
            <input
              id={`${errorId}-in`}
              autoFocus
              value={draft}
              maxLength={SUBJECT_NAME_MAX}
              placeholder={addNew?.placeholder}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                // Back to the list instead of closing the popover.
                e.preventDefault();
                e.stopPropagation();
                setMode("list");
                setDraft("");
                setError(null);
              }}
              className="min-h-10 w-full rounded-xl border border-card-line bg-card px-3 text-sm font-semibold text-ink aria-invalid:border-danger"
            />
            {error ? (
              <p id={errorId} role="alert" className="m-0 text-xs font-semibold text-danger">
                {error}
              </p>
            ) : (
              <p className="m-0 text-xs text-muted">Enter để thêm · Esc để quay lại</p>
            )}
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}

const STATUS_TONE = (s: PlanStatus): Tone => ({ attr: "data-status", key: s });
const STATUS_OPTIONS: FieldOption[] = STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s], tone: STATUS_TONE(s) }));
const PRIORITY_OPTIONS: FieldOption[] = PRIORITY_ORDER.map((p) => ({
  value: p,
  label: PRIORITY_LABEL[p],
  tone: { attr: "data-prio", key: p },
}));

export function StatusSelect({ status, onChange, ...ui }: SelectUi & { status: PlanStatus; onChange: (s: PlanStatus) => void }) {
  return (
    <FieldSelect
      {...ui}
      label="Trạng thái"
      triggerDot
      value={status}
      options={STATUS_OPTIONS}
      onChange={(v) => onChange(v as PlanStatus)}
    />
  );
}

export function PrioritySelect({ prio, onChange, ...ui }: SelectUi & { prio: PlanPriority; onChange: (p: PlanPriority) => void }) {
  return (
    <FieldSelect
      {...ui}
      label="Ưu tiên"
      value={prio}
      options={PRIORITY_OPTIONS}
      onChange={(v) => onChange(v as PlanPriority)}
    />
  );
}

/**
 * Môn: "Cá nhân", the subjects that are not archived (plus the task's own subject when it is archived, marked), and "+ Môn mới…".
 * The value is the subject's id; "" is Cá nhân.
 */
export function CourseSelect({ subjectId, onChange, ...ui }: SelectUi & { subjectId: string | null; onChange: (id: string | null) => void }) {
  const { active, byId } = useSubjectList();
  const create = useSubjects((s) => s.create);
  const own = byId(subjectId);
  const listed = own && own.archivedAt ? [...active, own] : active;
  const options: FieldOption[] = [
    { value: "", label: SUBJECT_COPY.personal, tone: { attr: "data-course", key: "personal" } },
    ...listed.map((s) => ({
      value: s.id,
      label: s.archivedAt ? `${s.name} ${SUBJECT_COPY.archivedTag}` : s.name,
      tone: { attr: "data-course" as const, key: "subject", style: subjectPillStyle(s.color) },
    })),
  ];
  return (
    <FieldSelect
      {...ui}
      label="Môn"
      value={own ? own.id : ""}
      options={options}
      onChange={(v) => onChange(v || null)}
      addNew={{
        label: "+ Môn mới…",
        placeholder: "Tên môn, ví dụ ABC123",
        onAdd: (name) => {
          const r = create(name);
          return r.ok ? { ok: true, value: r.subject.id } : r;
        },
      }}
    />
  );
}
