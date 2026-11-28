"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EDITOR_COPY, NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { PLAN_ICONS } from "@/config/plan";
import { TEXT_COLORS, isFormattable, type BlockKind } from "@/lib/note-blocks";
import { cn } from "@/lib/utils";
import type { BlockFormat, NoteBlock } from "@/types/nexus";

const INSERT: { kind: BlockKind; icon: string }[] = [
  { kind: "p", icon: NOTE_ICONS.p },
  { kind: "h", icon: NOTE_ICONS.h },
  { kind: "check", icon: NOTE_ICONS.check },
  { kind: "quote", icon: NOTE_ICONS.quote },
  { kind: "code", icon: NOTE_ICONS.code },
  { kind: "table", icon: NOTE_ICONS.table },
];

const ALIGN: { value: NonNullable<BlockFormat["a"]>; icon: string; label: string }[] = [
  { value: "left", icon: NOTE_ICONS.left, label: TOOLBAR_COPY.left },
  { value: "center", icon: NOTE_ICONS.center, label: TOOLBAR_COPY.center },
  { value: "right", icon: NOTE_ICONS.right, label: TOOLBAR_COPY.right },
  { value: "justify", icon: NOTE_ICONS.justify, label: TOOLBAR_COPY.justify },
];

const BTN =
  "grid size-9 shrink-0 place-items-center rounded-lg border-0 bg-transparent p-0 text-ink hover:bg-hover aria-pressed:bg-selected aria-pressed:text-selected-ink disabled:opacity-35 disabled:hover:bg-transparent";

/** Keeps the text box that is being edited focused when a toolbar button is pressed, so the button acts on that block. */
const keepFocus = { onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() };

function Button({ label, icon, pressed, disabled, onClick, children }: { label: string; icon?: string; pressed?: boolean; disabled?: boolean; onClick: () => void; children?: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className={BTN} {...keepFocus}>
      {icon && <Icon d={icon} size={17} strokeWidth={2} />}
      {children}
    </button>
  );
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-card-line" />;

type Props = {
  /** The block the person is editing now (formatting acts on it), if any. */
  active: NoteBlock | undefined;
  onInsert: (kind: BlockKind) => void;
  /** Sets one format of the active block (`undefined` takes it off). */
  onFormat: (key: keyof BlockFormat, value: BlockFormat[keyof BlockFormat] | undefined) => void;
  onAttach: () => void;
};

/**
 * One bordered bar of icons above the text of a note: add a block (paragraph, heading, checklist, quote, code, table), format the
 * block being edited (bold, italic, underline, color, alignment: the whole block) and attach a file. The bar never takes the focus
 * from the text box, so what is pressed acts on the block being written.
 */
export function NoteToolbar({ active, onInsert, onFormat, onAttach }: Props) {
  const text = isFormattable(active) ? active : undefined;
  const heading = active?.k === "h";
  return (
    <div role="toolbar" aria-label={TOOLBAR_COPY.label} className="flex flex-wrap items-center gap-0.5 rounded-xl border border-card-line bg-card p-1">
      <div role="group" aria-label={TOOLBAR_COPY.insert} className="flex items-center gap-0.5">
        {INSERT.map(({ kind, icon }) => (
          <Button key={kind} label={EDITOR_COPY.add[kind]} icon={icon} onClick={() => onInsert(kind)} />
        ))}
      </div>
      <Divider />
      <div role="group" aria-label={TOOLBAR_COPY.format} className="flex items-center gap-0.5" title={text ? undefined : TOOLBAR_COPY.formatHint}>
        <Button label={heading ? TOOLBAR_COPY.headingBold : TOOLBAR_COPY.bold} icon={NOTE_ICONS.bold} pressed={heading || !!text?.b} disabled={!text || heading} onClick={() => onFormat("b", text?.b ? undefined : true)} />
        <Button label={TOOLBAR_COPY.italic} icon={NOTE_ICONS.italic} pressed={!!text?.i} disabled={!text} onClick={() => onFormat("i", text?.i ? undefined : true)} />
        <Button label={TOOLBAR_COPY.underline} icon={NOTE_ICONS.underline} pressed={!!text?.u} disabled={!text} onClick={() => onFormat("u", text?.u ? undefined : true)} />
        <Popover>
          <PopoverTrigger disabled={!text} aria-label={TOOLBAR_COPY.color} title={TOOLBAR_COPY.color} className={cn(BTN, "relative")} {...keepFocus}>
            <Icon d={NOTE_ICONS.color} size={17} strokeWidth={2} />
            <span aria-hidden="true" className="absolute bottom-1 h-[3px] w-4 rounded-full" style={{ background: text?.c ?? "var(--ink)" }} />
          </PopoverTrigger>
          <PopoverContent aria-label={TOOLBAR_COPY.color} className="w-[188px] flex-row flex-wrap gap-1 p-2">
            <button
              type="button"
              aria-label={TOOLBAR_COPY.noColor}
              title={TOOLBAR_COPY.noColor}
              aria-pressed={!text?.c}
              onClick={() => onFormat("c", undefined)}
              className="grid size-8 place-items-center rounded-full border border-card-line bg-card p-0 aria-pressed:ring-2 aria-pressed:ring-focus"
            >
              <span aria-hidden="true" className="size-4 rounded-full bg-ink" />
            </button>
            {TEXT_COLORS.map((color, i) => (
              <button
                key={color}
                type="button"
                aria-label={TOOLBAR_COPY.colorName(i)}
                aria-pressed={text?.c === color}
                onClick={() => onFormat("c", color)}
                className="grid size-8 place-items-center rounded-full border border-card-line bg-card p-0 aria-pressed:ring-2 aria-pressed:ring-focus"
              >
                <span aria-hidden="true" className="size-4 rounded-full" style={{ background: color }} />
              </button>
            ))}
          </PopoverContent>
        </Popover>
      </div>
      <Divider />
      <div role="group" aria-label={TOOLBAR_COPY.align} className="flex items-center gap-0.5">
        {ALIGN.map(({ value, icon, label }) => (
          <Button key={value} label={label} icon={icon} pressed={(text?.a ?? "left") === value && !!text} disabled={!text} onClick={() => onFormat("a", value)} />
        ))}
      </div>
      <Divider />
      <Button label={TOOLBAR_COPY.attach} icon={PLAN_ICONS.clip} onClick={onAttach} />
    </div>
  );
}
