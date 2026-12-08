"use client";

import { useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { pillClass } from "@/components/plan-table/pills";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { OPTION_COPY } from "@/config/plan-options";
import { PLAN_ICONS } from "@/config/plan";
import { cn } from "@/lib/utils";

/** How an option is colored: one of the [data-course|status|prio] pill rules, plus optional inline variables. */
export type Tone = {
  attr: "data-course" | "data-status" | "data-prio";
  key: string;
  style?: CSSProperties;
};
export const toneProps = (t: Tone) => ({ [t.attr]: t.key, style: t.style });

export type PickerOption = {
  value: string;
  label: string;
  tone: Tone;
  /** A small word after the name (what a status counts as). */
  hint?: string;
  /** Can be renamed, recolored and removed (the built-in ones cannot). */
  editable?: boolean;
  /** In a grouped list (statuses): the id of the group it is listed under. */
  group?: string;
};

export type ColorChoice = { id: string; name: string; hex: string };

/** What the edit panel of an option can do. A function that returns a string answers with the reason it did not work. */
export type PickerEditor = {
  colors: ColorChoice[];
  read: (value: string) => { name: string; color: string; group?: string } | null;
  rename: (value: string, name: string) => string | null;
  recolor: (value: string, colorId: string) => void;
  groups?: { id: string; label: string }[];
  regroup?: (value: string, group: string) => void;
  remove: (value: string) => string | null;
};

export type PickerCreate = {
  /** `group` is the group the person added it under (grouped lists only). */
  onCreate: (name: string, group?: string) => { ok: true; value: string } | { ok: false; error: string };
};

type Props = {
  value: string;
  options: PickerOption[];
  onPick: (value: string) => void;
  /** Field name for screen readers ("Môn", "Trạng thái", "Ưu tiên"). */
  label: string;
  /** Show the colored dot inside the trigger pill (status). */
  triggerDot?: boolean;
  create?: PickerCreate;
  editor?: PickerEditor;
  /** Lists the options under these headings, each with its own "+" to add one there (Trạng thái, like Notion's status groups). */
  groups?: { id: string; label: string }[];
  /** Flat lists: the words of the row at the bottom that adds an option ("Thêm môn"). */
  addLabel?: string;
  /** Called with true while the menu is open, so the table can keep rows still. */
  onEditingChange?: (editing: boolean) => void;
  /** Always show the small arrow (the detail dialog); the table shows it on hover/focus. */
  showArrow?: boolean;
  className?: string;
};

const strip = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d");

type Mode = { kind: "list" } | { kind: "edit"; value: string; fresh: boolean };

/** ArrowUp/Down/Home/End move between the menu's buttons. */
export function onMenuKeys(e: KeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
  if ((e.target as HTMLElement).tagName === "INPUT" && (e.key === "Home" || e.key === "End")) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-nav]")];
  const i = items.indexOf(document.activeElement as HTMLElement);
  const from = i < 0 ? (e.key === "ArrowUp" ? items.length : -1) : i;
  e.preventDefault();
  const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : from + (e.key === "ArrowDown" ? 1 : -1);
  items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
}

/**
 * Pill that opens a menu right under it (the Môn, Trạng thái and Ưu tiên cells): a box to search or type a new option, the options as
 * colored chips, a ⋯ on each one the person made to rename it, choose its color (and what a status counts as) or remove it, and
 * "Tạo “…”" when what was typed matches none. Esc steps back (edit panel → list → close), Enter picks or creates.
 */
export function OptionPicker({
  value,
  options,
  onPick,
  label,
  triggerDot,
  create,
  editor,
  groups,
  addLabel,
  onEditingChange,
  showArrow,
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>({ kind: "list" });
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  /** The inline row where a new option is typed: under a group's heading, or (flat lists) at the bottom. null = not adding. */
  const [adding, setAdding] = useState<{ group?: string } | null>(null);
  const [addDraft, setAddDraft] = useState("");
  const errorId = useId();
  // Scopes initial focus to THIS popup: another one may still be fading out in the DOM.
  const popupRef = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? options[0];

  const changeOpen = (next: boolean) => {
    setOpen(next);
    onEditingChange?.(next);
    if (!next) {
      setMode({ kind: "list" });
      setQuery("");
      setError(null);
      setAdding(null);
      setAddDraft("");
    }
  };
  const pick = (v: string) => {
    onPick(v);
    changeOpen(false);
  };
  const edit = (v: string, fresh = false) => {
    setNameDraft(editor?.read(v)?.name ?? "");
    setError(null);
    setMode({ kind: "edit", value: v, fresh });
  };
  const back = () => {
    setMode({ kind: "list" });
    setError(null);
  };

  const q = strip(query.trim());
  const shown = useMemo(() => (q ? options.filter((o) => strip(o.label).includes(q)) : options), [options, q]);
  const exact = options.some((o) => strip(o.label) === q);
  const canCreate = !!create && q.length > 0 && !exact;

  /** Makes the option (named by what was typed in the search box or in the inline row) and opens its panel to choose the color. */
  const doCreate = (name: string, group?: string) => {
    if (!create) return;
    const result = create.onCreate(name, group);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setQuery("");
    setAdding(null);
    setAddDraft("");
    if (editor) edit(result.value, true);
    else pick(result.value);
  };
  const startAdd = (group?: string) => {
    setError(null);
    setAddDraft("");
    setAdding({ group });
  };
  const cancelAdd = () => {
    setAdding(null);
    setAddDraft("");
    setError(null);
  };

  /** Applies a renamed option; false (and the reason shown) when the name is refused. */
  const commitName = (v: string): boolean => {
    const was = editor?.read(v)?.name;
    if (!editor || nameDraft === was) return true;
    const reason = editor.rename(v, nameDraft);
    setError(reason);
    if (reason) return false;
    setNameDraft(editor.read(v)?.name ?? nameDraft);
    return true;
  };

  const leaveEdit = (v: string, fresh: boolean) => {
    if (!commitName(v)) return;
    if (fresh) pick(v);
    else back();
  };

  const row = (o: PickerOption) => {
    const selected = o.value === value;
    return (
      <div
        key={o.value || "__empty"}
        role="presentation"
        className="group/row flex items-center rounded-[10px] hover:bg-track focus-within:bg-track"
      >
        <button
          type="button"
          role="option"
          data-nav=""
          aria-selected={selected}
          tabIndex={selected ? 0 : -1}
          onClick={() => pick(o.value)}
          className="flex min-h-10 min-w-0 flex-auto items-center gap-2 rounded-[10px] border-0 bg-transparent px-2.5 text-left text-sm font-semibold text-ink focus-visible:outline-none"
        >
          <span {...toneProps(o.tone)} className={cn(pillClass, "min-w-0 max-w-full")}>
            {triggerDot && <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-(--pill-dot)" />}
            <span className="truncate">{o.label}</span>
          </span>
          {o.hint && <span className="shrink-0 text-xs font-normal text-muted">{o.hint}</span>}
          {selected && <Icon d={ICONS.check} size={15} strokeWidth={2.5} className="ml-auto shrink-0 text-live" />}
        </button>
        {editor && o.editable && (
          <button
            type="button"
            data-nav=""
            aria-label={OPTION_COPY.edit(o.label)}
            onClick={() => edit(o.value)}
            className="mr-1 grid size-8 shrink-0 place-items-center rounded-lg border-0 bg-transparent p-0 text-muted opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 hover:bg-card hover:text-ink focus-visible:opacity-100 focus-visible:outline-2 pointer-coarse:opacity-100"
          >
            <Icon d={ICONS.more} size={17} strokeWidth={3} />
          </button>
        )}
      </div>
    );
  };

  const inlineAdd = (group?: string) => (
    <div className="flex flex-col gap-1 px-1.5 py-1">
      <input
        autoFocus
        value={addDraft}
        maxLength={60}
        placeholder={OPTION_COPY.newPlaceholder}
        aria-label={OPTION_COPY.newPlaceholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => {
          setAddDraft(e.target.value);
          setError(null);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter") {
            e.preventDefault();
            doCreate(addDraft, group);
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            cancelAdd();
          }
        }}
        className="min-h-10 w-full rounded-xl border-2 border-focus bg-card px-3 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-muted aria-invalid:border-danger"
      />
      {error ? (
        <p id={errorId} role="alert" className="m-0 px-1 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : (
        <p className="m-0 px-1 text-xs text-muted">{OPTION_COPY.addHint}</p>
      )}
    </div>
  );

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
        className="max-h-[min(78dvh,560px)] w-[260px] gap-1 overflow-y-auto p-2"
        initialFocus={() =>
          (create && !groups
            ? popupRef.current?.querySelector<HTMLElement>("input")
            : popupRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')) ?? true
        }
        onKeyDown={onMenuKeys}
      >
        {mode.kind === "list" ? (
          <>
            {create && !groups && (
              <input
                value={query}
                maxLength={60}
                placeholder={OPTION_COPY.searchPlaceholder}
                aria-label={OPTION_COPY.searchPlaceholder}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.nativeEvent.isComposing) return;
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (canCreate) doCreate(query);
                    else if (shown.length >= 1 && q) pick((shown.find((o) => strip(o.label) === q) ?? shown[0]).value);
                  } else if (e.key === "Escape" && query) {
                    // first Esc clears what was typed; the next one closes the menu
                    e.preventDefault();
                    e.stopPropagation();
                    setQuery("");
                    setError(null);
                  }
                }}
                className="mb-1 min-h-10 w-full rounded-xl border border-card-line bg-card px-3 text-sm font-semibold text-ink placeholder:font-normal placeholder:text-muted aria-invalid:border-danger"
              />
            )}
            <div role="listbox" aria-label={label} className="flex flex-col gap-0.5">
              {groups
                ? groups.map((g) => (
                    <div key={g.id} role="group" aria-label={g.label} className="flex flex-col gap-0.5 pb-1">
                      <div className="flex items-center justify-between px-2.5 pt-1.5">
                        <span className="text-xs font-bold text-muted">{g.label}</span>
                        {create && (
                          <button
                            type="button"
                            data-nav=""
                            aria-label={OPTION_COPY.addToGroup(g.label)}
                            onClick={() => startAdd(g.id)}
                            className="grid size-7 place-items-center rounded-lg border-0 bg-transparent p-0 text-muted hover:bg-track hover:text-ink focus-visible:bg-track focus-visible:outline-none"
                          >
                            <Icon d={PLAN_ICONS.plus} size={15} strokeWidth={2.4} />
                          </button>
                        )}
                      </div>
                      {shown.filter((o) => o.group === g.id).map((o) => row(o))}
                      {adding?.group === g.id && inlineAdd(g.id)}
                    </div>
                  ))
                : shown.map((o) => row(o))}
              {shown.length === 0 && !canCreate && !groups && <p className="m-0 px-2.5 py-2 text-sm text-muted">{OPTION_COPY.none}</p>}
            </div>
            {canCreate && !groups && (
              <button
                type="button"
                data-nav=""
                onClick={() => doCreate(query)}
                className="mt-0.5 flex min-h-10 w-full items-center gap-2 rounded-[10px] border-0 border-t border-card-line bg-transparent px-2.5 text-left text-sm font-semibold text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none"
              >
                <span aria-hidden="true" className="text-muted">
                  +
                </span>
                <span className="min-w-0 truncate">{OPTION_COPY.create(query.trim())}</span>
              </button>
            )}
            {create &&
              !groups &&
              !canCreate &&
              (adding ? (
                inlineAdd()
              ) : (
                <button
                  type="button"
                  data-nav=""
                  onClick={() => startAdd()}
                  className="mt-0.5 flex min-h-10 w-full items-center gap-2 rounded-[10px] border-0 border-t border-card-line bg-transparent px-2.5 text-left text-sm font-semibold text-muted hover:bg-track hover:text-ink focus-visible:bg-track focus-visible:outline-none"
                >
                  <Icon d={PLAN_ICONS.plus} size={15} strokeWidth={2.4} />
                  <span className="min-w-0 truncate">{addLabel ?? OPTION_COPY.add}</span>
                </button>
              ))}
            {error && !adding && (
              <p id={errorId} role="alert" className="m-0 px-2.5 pt-1 text-xs font-semibold text-danger">
                {error}
              </p>
            )}
          </>
        ) : (
          editor && (
            <EditPanel
              value={mode.value}
              editor={editor}
              nameDraft={nameDraft}
              onNameDraft={(v) => {
                setNameDraft(v);
                setError(null);
              }}
              error={error}
              errorId={errorId}
              onCommitName={() => void commitName(mode.value)}
              onBack={() => leaveEdit(mode.value, false)}
              onDone={() => leaveEdit(mode.value, mode.fresh)}
              onRemove={() => {
                const reason = editor.remove(mode.value);
                if (reason) setError(reason);
                else back();
              }}
              fresh={mode.fresh}
            />
          )
        )}
      </PopoverContent>
    </Popover>
  );
}

type EditProps = {
  value: string;
  editor: PickerEditor;
  nameDraft: string;
  onNameDraft: (v: string) => void;
  error: string | null;
  errorId: string;
  onCommitName: () => void;
  onBack: () => void;
  onDone: () => void;
  onRemove: () => void;
  fresh: boolean;
};

/** The panel of one option: its name, a Xóa row, (for a status) what it counts as, and the color list. Esc goes back to the list. */
function EditPanel({ value, editor, nameDraft, onNameDraft, error, errorId, onCommitName, onBack, onDone, onRemove, fresh }: EditProps) {
  const info = editor.read(value);
  return (
    <div
      className="flex flex-col gap-1"
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onBack();
      }}
    >
      <div className="flex items-center gap-1">
        <button
          type="button"
          data-nav=""
          aria-label="Quay lại danh sách"
          onClick={onBack}
          className="grid size-8 place-items-center rounded-lg border-0 bg-transparent p-0 text-muted hover:bg-track hover:text-ink"
        >
          <Icon d={ICONS.chevronLeft} size={16} strokeWidth={2.5} />
        </button>
        <span className="text-[13px] font-bold text-muted">{fresh ? "Tùy chọn mới" : "Sửa tùy chọn"}</span>
      </div>
      <label className="sr-only" htmlFor={`${errorId}-name`}>
        {OPTION_COPY.name}
      </label>
      <input
        id={`${errorId}-name`}
        autoFocus
        value={nameDraft}
        maxLength={60}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => onNameDraft(e.target.value)}
        onBlur={onCommitName}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onDone();
          }
        }}
        onFocus={(e) => e.currentTarget.select()}
        className="min-h-10 w-full rounded-xl border-2 border-focus bg-card px-3 text-sm font-semibold text-ink aria-invalid:border-danger"
      />
      {error && (
        <p id={errorId} role="alert" className="m-0 px-1 text-xs font-semibold text-danger">
          {error}
        </p>
      )}
      <button
        type="button"
        data-nav=""
        onClick={onRemove}
        className="mt-1 flex min-h-10 w-full items-center gap-2.5 rounded-[10px] border-0 bg-transparent px-2.5 text-left text-sm font-semibold text-danger hover:bg-track focus-visible:bg-track focus-visible:outline-none"
      >
        <Icon d={ICONS.trash} size={16} />
        {OPTION_COPY.remove}
      </button>

      {editor.groups && editor.regroup && (
        <div role="group" aria-label={OPTION_COPY.countsAs} className="flex flex-col gap-1 border-t border-card-line pt-2">
          <span className="px-1 text-xs font-bold text-muted">{OPTION_COPY.countsAs}</span>
          <div className="flex flex-wrap gap-1">
            {editor.groups.map((g) => (
              <button
                key={g.id}
                type="button"
                data-nav=""
                aria-pressed={info?.group === g.id}
                onClick={() => editor.regroup?.(value, g.id)}
                className="min-h-8 rounded-pill border border-card-line bg-card px-2.5 text-[12.5px] font-semibold text-ink hover:bg-hover aria-pressed:border-selected aria-pressed:bg-selected aria-pressed:text-selected-ink"
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div role="group" aria-label={OPTION_COPY.color} className="flex flex-col gap-0.5 border-t border-card-line pt-2">
        <span className="px-1 pb-0.5 text-xs font-bold text-muted">{OPTION_COPY.color}</span>
        <div className="grid grid-cols-2 gap-0.5">
          {editor.colors.map((c) => (
            <button
              key={c.id}
              type="button"
              data-nav=""
              aria-pressed={info?.color === c.id}
              onClick={() => editor.recolor(value, c.id)}
              className="flex min-h-9 min-w-0 items-center gap-2 rounded-[10px] border-0 bg-transparent px-2 text-left text-[13px] font-semibold text-ink hover:bg-track focus-visible:bg-track focus-visible:outline-none"
            >
              <span aria-hidden="true" className="grid size-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: c.hex }}>
                {info?.color === c.id && <Icon d={ICONS.check} size={12} strokeWidth={3.2} className="text-white" />}
              </span>
              <span className="min-w-0 flex-auto truncate">{c.name}</span>
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        data-nav=""
        onClick={onDone}
        className="mt-1.5 min-h-10 rounded-pill border-0 bg-accent px-4 text-sm font-bold text-accent-ink hover:brightness-110"
      >
        {OPTION_COPY.done}
      </button>
    </div>
  );
}
