"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { TableMenu } from "@/components/notes/table-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EDITOR_COPY, FRAME_COPY, LIST_COPY, NOTE_ICONS, TOOLBAR_COPY } from "@/config/notes";
import { ICONS } from "@/config/icons";
import { PLAN_ICONS } from "@/config/plan";
import { BULLET_STYLES, FRAME_COLORS, FRAME_HEX, HIGHLIGHT_COLORS, NUMBER_STYLES, defaultSizeOf, highlightCss, kindOf, sizesFor, TEXT_COLORS, isFormattable, type BlockKind } from "@/lib/note-blocks";
import type { CaseMode } from "@/lib/text-case";
import { cn } from "@/lib/utils";
import type { BlockFormat, FrameColor, ListStyle, NoteBlock } from "@/types/nexus";

const KINDS: { kind: BlockKind; icon: string }[] = [
  { kind: "h", icon: NOTE_ICONS.h },
  { kind: "check", icon: NOTE_ICONS.check },
  { kind: "quote", icon: NOTE_ICONS.quote },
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

/**
 * The button of a kind of list and, beside it, the arrow of its gallery (as in Word): the button makes the first style of the kind (again: back to a paragraph), the gallery
 * picks the look of the marks, for the list being written or for the paragraphs selected.
 */
function ListButton({ kind, active, onChoose, onList }: { kind: "bullet" | "number"; active: NoteBlock | undefined; onChoose: () => void; onList: (style: ListStyle) => void }) {
  const [open, setOpen] = useState(false);
  const styles = kind === "bullet" ? BULLET_STYLES : NUMBER_STYLES;
  const now = active?.k === "check" ? active.list : undefined;
  return (
    <span className="flex items-center">
      <Button label={EDITOR_COPY.add[kind]} icon={NOTE_ICONS[kind]} pressed={active !== undefined && kindOf(active) === kind} onClick={onChoose} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger aria-label={LIST_COPY.more[kind]} title={LIST_COPY.more[kind]} className="-ml-1 grid h-9 w-4 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink" {...keepFocus}>
          <Icon d={ICONS.chevron} size={11} strokeWidth={2.4} />
        </PopoverTrigger>
        <PopoverContent aria-label={LIST_COPY.more[kind]} className="w-[min(300px,calc(100vw-24px))] flex-row flex-wrap gap-1.5 p-2">
          {styles.map((style) => (
            <button
              key={style}
              type="button"
              aria-label={LIST_COPY.style[style].name}
              title={LIST_COPY.style[style].name}
              aria-pressed={now === style}
              onClick={() => {
                onList(style);
                setOpen(false);
              }}
              className="flex h-16 w-[88px] cursor-pointer flex-col items-start justify-center gap-0.5 rounded-lg border border-card-line bg-card px-3 py-1.5 text-left text-[13px] leading-tight text-ink hover:bg-hover aria-pressed:ring-2 aria-pressed:ring-focus"
              {...keepFocus}
            >
              {LIST_COPY.style[style].sample.map((mark, i) => (
                <span key={i} className="flex w-full items-center gap-1.5 tabular-nums">
                  <span className="w-6 shrink-0 text-right">{mark}</span>
                  <span aria-hidden="true" className="h-[3px] flex-1 rounded-full bg-soft/60" />
                </span>
              ))}
            </button>
          ))}
        </PopoverContent>
      </Popover>
    </span>
  );
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-card-line" />;

type Props = {
  /** The block the person is writing now (the buttons show what it is, and act on it), if any. */
  active: NoteBlock | undefined;
  /** False while a block that cannot be formatted (code, checklist, table) is being written. */
  canFormat: boolean;
  /** Turns the block being written (or the paragraphs selected) into this kind (heading, a list, checklist, quote, code), or adds a table after it. */
  onChoose: (kind: BlockKind) => void;
  /** The frame the block being written (or every block selected) stands in; the button puts the text in one or takes it out. */
  frame: FrameColor | undefined;
  /** The button "Khung": a gray frame at one click (again: out of it); a frame of code becomes text in a frame. */
  onFrame: () => void;
  /** A style from the gallery of a list: the list being written changes its marks, or the block (the paragraphs selected) becomes a list in it. */
  onList: (style: ListStyle) => void;
  /** What the selected text (or, with nothing selected, the whole block) has now: the buttons show it and turn it on or off. */
  style: { b: boolean; i: boolean; u: boolean; c: string | undefined; h: string | undefined; z: number | undefined; zMixed: boolean };
  /** Sets one format of the selected text (`undefined` takes it off). */
  onFormat: (key: keyof BlockFormat | "h" | "z", value: BlockFormat[keyof BlockFormat] | number | undefined) => void;
  onAttach: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Changes the case of the selected text (the letters themselves change). */
  onCase: (mode: CaseMode) => void;
  /** A table of this size (the grid of the table button). */
  onInsertTable: (rows: number, cols: number) => void;
  /** What the selected text would make as a table, looked at when the table menu opens. */
  readTableSelection: () => { rows: number; cols: number; apply: () => void } | null;
};

/**
 * One bordered bar of icons under the text of a note: the kind of block (heading, checklist, quote, code; a paragraph is what every
 * block is until one of these is pressed, and pressing it again goes back to it; and a table), the format of the block being written
 * (bold, italic, underline, color, alignment: the whole block) and attaching a file. The bar never takes the focus from the text box, so
 * what is pressed acts on the block being written.
 */
export function NoteToolbar({ active, canFormat, onChoose, onList, frame, onFrame, style, onFormat, onAttach, canUndo, canRedo, onUndo, onRedo, onCase, onInsertTable, readTableSelection }: Props) {
  const text = isFormattable(active) ? active : undefined;
  const heading = active?.k === "h";
  // the size and case menus close when one is chosen (the color ones stay open to try several)
  const [sizeOpen, setSizeOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);
  const [frameOpen, setFrameOpen] = useState(false);
  return (
    <div role="toolbar" aria-label={TOOLBAR_COPY.label} className="nx-scroll mx-auto flex w-fit max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-card-line bg-menu p-1 shadow-[0_6px_22px_rgba(0,0,0,.12)]">
      <div role="group" aria-label={TOOLBAR_COPY.history} className="flex items-center gap-0.5">
        <Button label={TOOLBAR_COPY.undo} icon={NOTE_ICONS.undo} disabled={!canUndo} onClick={onUndo} />
        <Button label={TOOLBAR_COPY.redo} icon={NOTE_ICONS.redo} disabled={!canRedo} onClick={onRedo} />
      </div>
      <Divider />
      <div role="group" aria-label={TOOLBAR_COPY.insert} className="flex items-center gap-0.5">
        {KINDS.slice(0, 1).map(({ kind, icon }) => (
          <Button key={kind} label={EDITOR_COPY.add[kind]} icon={icon} pressed={active !== undefined && kindOf(active) === kind} onClick={() => onChoose(kind)} />
        ))}
        <ListButton kind="bullet" active={active} onChoose={() => onChoose("bullet")} onList={onList} />
        <ListButton kind="number" active={active} onChoose={() => onChoose("number")} onList={onList} />
        {KINDS.slice(1).map(({ kind, icon }) => (
          <Button key={kind} label={EDITOR_COPY.add[kind]} icon={icon} pressed={active !== undefined && kindOf(active) === kind} onClick={() => onChoose(kind)} />
        ))}
        <TableMenu onInsert={onInsertTable} readSelection={readTableSelection} className={BTN} />
      </div>
      <Divider />
      <div role="group" aria-label={TOOLBAR_COPY.format} className="flex items-center gap-0.5" title={canFormat ? undefined : TOOLBAR_COPY.formatHint}>
        <Button label={heading ? TOOLBAR_COPY.headingBold : TOOLBAR_COPY.bold} icon={NOTE_ICONS.bold} pressed={heading || style.b} disabled={!canFormat || heading} onClick={() => onFormat("b", style.b ? undefined : true)} />
        <Button label={TOOLBAR_COPY.italic} icon={NOTE_ICONS.italic} pressed={style.i} disabled={!canFormat} onClick={() => onFormat("i", style.i ? undefined : true)} />
        <Button label={TOOLBAR_COPY.underline} icon={NOTE_ICONS.underline} pressed={style.u} disabled={!canFormat} onClick={() => onFormat("u", style.u ? undefined : true)} />
        <Popover>
          <PopoverTrigger disabled={!canFormat} aria-label={TOOLBAR_COPY.color} title={TOOLBAR_COPY.color} className={cn(BTN, "relative")} {...keepFocus}>
            <Icon d={NOTE_ICONS.color} size={17} strokeWidth={2} />
            <span aria-hidden="true" className="absolute bottom-1 h-[3px] w-4 rounded-full" style={{ background: style.c ?? "var(--ink)" }} />
          </PopoverTrigger>
          <PopoverContent aria-label={TOOLBAR_COPY.color} className="w-[188px] flex-row flex-wrap gap-1 p-2">
            <button
              type="button"
              aria-label={TOOLBAR_COPY.noColor}
              title={TOOLBAR_COPY.noColor}
              aria-pressed={!style.c}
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
                aria-pressed={style.c === color}
                onClick={() => onFormat("c", color)}
                className="grid size-8 place-items-center rounded-full border border-card-line bg-card p-0 aria-pressed:ring-2 aria-pressed:ring-focus"
              >
                <span aria-hidden="true" className="size-4 rounded-full" style={{ background: color }} />
              </button>
            ))}
          </PopoverContent>
        </Popover>
        <Popover open={sizeOpen} onOpenChange={setSizeOpen}>
          <PopoverTrigger
            disabled={!canFormat}
            aria-label={TOOLBAR_COPY.sizeValue(style.zMixed ? "–" : (style.z ?? defaultSizeOf(active)))}
            title={TOOLBAR_COPY.size}
            className="flex h-9 min-w-[52px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border-0 bg-transparent px-2 text-[13px] font-bold text-ink tabular-nums hover:bg-hover disabled:opacity-35 disabled:hover:bg-transparent"
            {...keepFocus}
          >
            {style.zMixed ? "–" : (style.z ?? defaultSizeOf(active))}
            <Icon d={ICONS.chevron} size={12} strokeWidth={2.5} className="text-muted" />
          </PopoverTrigger>
          <PopoverContent aria-label={TOOLBAR_COPY.size} className="w-[148px] gap-0.5 p-1.5">
            {sizesFor(active).map((px) => {
              const isDefault = px === defaultSizeOf(active);
              const on = !style.zMixed && (style.z ?? defaultSizeOf(active)) === px;
              return (
                <button
                  key={px}
                  type="button"
                  aria-label={isDefault ? `${TOOLBAR_COPY.sizeName(px)}, ${TOOLBAR_COPY.sizeDefaultTag}` : TOOLBAR_COPY.sizeName(px)}
                  aria-pressed={on}
                  onClick={() => {
                    onFormat("z", isDefault ? undefined : px);
                    setSizeOpen(false);
                  }}
                  className="flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-[10px] border-0 bg-transparent px-3 text-left text-sm font-semibold text-ink tabular-nums hover:bg-track aria-pressed:bg-track"
                >
                  <span className="w-4 shrink-0">{on && <Icon d={ICONS.check} size={14} strokeWidth={2.6} />}</span>
                  <span>{px}</span>
                  {isDefault && <span className="text-xs font-normal text-muted">{TOOLBAR_COPY.sizeDefaultTag}</span>}
                </button>
              );
            })}
          </PopoverContent>
        </Popover>
        <Popover open={caseOpen} onOpenChange={setCaseOpen}>
          <PopoverTrigger disabled={!canFormat} aria-label={TOOLBAR_COPY.caseMenu} title={TOOLBAR_COPY.caseMenu} className={BTN} {...keepFocus}>
            <Icon d={NOTE_ICONS.case} size={17} strokeWidth={2} />
          </PopoverTrigger>
          <PopoverContent aria-label={TOOLBAR_COPY.caseMenu} className="w-[216px] gap-0.5 p-1.5">
            {(
              [
                ["upper", TOOLBAR_COPY.caseUpper],
                ["lower", TOOLBAR_COPY.caseLower],
                ["title", TOOLBAR_COPY.caseTitle],
              ] as [CaseMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  onCase(mode);
                  setCaseOpen(false);
                }}
                className="flex min-h-9 w-full cursor-pointer items-center rounded-[10px] border-0 bg-transparent px-3 text-left text-sm font-semibold text-ink hover:bg-track">
                {label}
              </button>
            ))}
          </PopoverContent>
        </Popover>
        <Popover>
          <PopoverTrigger disabled={!canFormat} aria-label={TOOLBAR_COPY.highlight} title={TOOLBAR_COPY.highlight} className={cn(BTN, "relative")} {...keepFocus}>
            <Icon d={NOTE_ICONS.highlight} size={17} strokeWidth={2} />
            <span aria-hidden="true" className="absolute bottom-1 h-[3px] w-4 rounded-full" style={{ background: style.h ?? "transparent" }} />
          </PopoverTrigger>
          <PopoverContent aria-label={TOOLBAR_COPY.highlight} className="w-[188px] flex-row flex-wrap gap-1 p-2">
            <button
              type="button"
              aria-label={TOOLBAR_COPY.noHighlight}
              title={TOOLBAR_COPY.noHighlight}
              aria-pressed={!style.h}
              onClick={() => onFormat("h", undefined)}
              className="grid size-8 place-items-center rounded-full border border-card-line bg-card p-0 text-muted aria-pressed:ring-2 aria-pressed:ring-focus"
            >
              <span aria-hidden="true" className="h-0.5 w-4 rotate-45 rounded-full bg-current" />
            </button>
            {HIGHLIGHT_COLORS.map((color, i) => (
              <button
                key={color}
                type="button"
                aria-label={TOOLBAR_COPY.highlightName(i)}
                aria-pressed={style.h === color}
                onClick={() => onFormat("h", color)}
                className="grid size-8 place-items-center rounded-full border border-card-line bg-card p-0 aria-pressed:ring-2 aria-pressed:ring-focus"
              >
                <span aria-hidden="true" className="size-4 rounded-full" style={{ background: highlightCss(color) }} />
              </button>
            ))}
          </PopoverContent>
        </Popover>
        <span className="flex items-center">
        <button type="button" aria-label={FRAME_COPY.button} title={FRAME_COPY.button} aria-pressed={frame !== undefined} disabled={!canFormat && active?.k !== "code"} onClick={onFrame} className={cn(BTN, "relative")} {...keepFocus}>
          <Icon d={NOTE_ICONS.frame} size={17} strokeWidth={2} />
          <span aria-hidden="true" className="absolute bottom-1 h-[3px] w-4 rounded-full" style={{ background: frame ? FRAME_HEX[frame] : "transparent" }} />
        </button>
        <Popover open={frameOpen} onOpenChange={setFrameOpen}>
          <PopoverTrigger aria-label={FRAME_COPY.more} title={FRAME_COPY.more} className="-ml-1 grid h-9 w-4 shrink-0 place-items-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink" {...keepFocus}>
            <Icon d={ICONS.chevron} size={11} strokeWidth={2.4} />
          </PopoverTrigger>
          <PopoverContent aria-label={FRAME_COPY.more} className="w-[min(236px,calc(100vw-24px))] flex-row flex-wrap gap-1.5 p-2">
            {FRAME_COLORS.map((color, i) => (
              <button
                key={color}
                type="button"
                aria-label={FRAME_COPY.colorLabel(FRAME_COPY.color[i])}
                title={FRAME_COPY.color[i]}
                aria-pressed={frame === color}
                onClick={() => {
                  onFormat("f", color);
                  setFrameOpen(false);
                }}
                className="grid size-9 cursor-pointer place-items-center rounded-lg border border-card-line bg-card p-0 aria-pressed:ring-2 aria-pressed:ring-focus"
                {...keepFocus}
              >
                <span aria-hidden="true" className="h-5 w-6 rounded-[4px] border-l-[3px]" style={{ borderColor: FRAME_HEX[color], background: `color-mix(in srgb, ${FRAME_HEX[color]} 22%, transparent)` }} />
              </button>
            ))}
            <button
              type="button"
              disabled={frame === undefined}
              onClick={() => {
                onFormat("f", undefined);
                setFrameOpen(false);
              }}
              className="flex min-h-9 w-full cursor-pointer items-center justify-center rounded-lg border border-card-line bg-card px-3 text-[13px] font-semibold text-ink hover:bg-hover disabled:cursor-default disabled:opacity-45 disabled:hover:bg-card"
              {...keepFocus}
            >
              {FRAME_COPY.none}
            </button>
          </PopoverContent>
        </Popover>
        </span>
      </div>
      <Divider />
      <div role="group" aria-label={TOOLBAR_COPY.align} className="flex items-center gap-0.5">
        {ALIGN.map(({ value, icon, label }) => (
          <Button key={value} label={label} icon={icon} pressed={(text?.a ?? "left") === value && !!text} disabled={!canFormat} onClick={() => onFormat("a", value)} />
        ))}
      </div>
      <Divider />
      <Button label={TOOLBAR_COPY.attach} icon={PLAN_ICONS.clip} onClick={onAttach} />
    </div>
  );
}
