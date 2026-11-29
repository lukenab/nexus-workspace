"use client";

import { useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { EDITOR_COPY, NOTE_ICONS, TABLE_MENU_COPY } from "@/config/notes";
import { TABLE_COLS_MAX } from "@/lib/note-blocks";
import { cn } from "@/lib/utils";

/** The picker offers this many rows and as many columns as a table may have; more rows are added with "Thêm hàng" or Tab. */
const PICK_ROWS = 8;

type Props = {
  /** Makes a table of this size after the block being written. */
  onInsert: (rows: number, cols: number) => void;
  /** What the selected text would make (see useNoteBlocks `selectionAsTable`); called when the menu opens, because that is when the selection is looked at. */
  readSelection: () => { rows: number; cols: number; apply: () => void } | null;
  className: string;
};

/**
 * The table button of the toolbar: choose the size of a new table by moving over a grid (or with the arrow keys and Enter), and, when text is
 * selected that has columns, turn that text into a table at once. The button does not take the focus from the text, so the selection stays.
 */
export function TableMenu({ onInsert, readSelection, className }: Props) {
  const [open, setOpen] = useState(false);
  const [convert, setConvert] = useState<ReturnType<Props["readSelection"]>>(null);
  const [at, setAt] = useState({ r: 3, c: 3 });

  const pick = (r: number, c: number) => {
    setOpen(false);
    onInsert(r, c);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    if (move) {
      e.preventDefault();
      setAt((p) => ({ r: Math.min(PICK_ROWS, Math.max(1, p.r + move[0])), c: Math.min(TABLE_COLS_MAX, Math.max(1, p.c + move[1])) }));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(at.r, at.c);
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setConvert(readSelection());
          setAt({ r: 3, c: 3 });
        }
        setOpen(next);
      }}
    >
      <PopoverTrigger aria-label={EDITOR_COPY.add.table} title={EDITOR_COPY.add.table} className={className} onMouseDown={(e) => e.preventDefault()}>
        <Icon d={NOTE_ICONS.table} size={17} strokeWidth={2} />
      </PopoverTrigger>
      <PopoverContent aria-label={TABLE_MENU_COPY.title} className="w-[236px] gap-3 p-3">
        {convert && (
          <>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                convert.apply();
              }}
              className="flex min-h-12 cursor-pointer flex-col items-start justify-center gap-0.5 rounded-xl border border-accent bg-card px-3 py-2 text-left font-[inherit] text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <span className="text-sm font-bold">{TABLE_MENU_COPY.fromSelection}</span>
              <span className="text-xs text-muted tabular-nums">{TABLE_MENU_COPY.size(convert.rows, convert.cols)}</span>
            </button>
            <div className="text-xs font-semibold text-muted">{TABLE_MENU_COPY.orPick}</div>
          </>
        )}
        {!convert && <div className="text-xs font-semibold text-muted">{TABLE_MENU_COPY.pick}</div>}
        <div
          role="group"
          aria-label={TABLE_MENU_COPY.gridLabel}
          tabIndex={0}
          onKeyDown={onKey}
          className="grid gap-[3px] rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus"
          style={{ gridTemplateColumns: `repeat(${TABLE_COLS_MAX}, 1fr)` }}
        >
          {Array.from({ length: PICK_ROWS * TABLE_COLS_MAX }, (_, k) => {
            const r = Math.floor(k / TABLE_COLS_MAX) + 1;
            const c = (k % TABLE_COLS_MAX) + 1;
            const on = r <= at.r && c <= at.c;
            return (
              <button
                key={k}
                type="button"
                tabIndex={-1}
                aria-label={TABLE_MENU_COPY.cellLabel(r, c)}
                onMouseEnter={() => setAt({ r, c })}
                onClick={() => pick(r, c)}
                className={cn("aspect-square cursor-pointer rounded-[4px] border p-0", on ? "border-accent bg-[color-mix(in_srgb,var(--accent)_30%,transparent)]" : "border-card-line bg-transparent")}
              />
            );
          })}
        </div>
        <div role="status" className="text-center text-sm font-bold tabular-nums">
          {TABLE_MENU_COPY.size(at.r, at.c)}
        </div>
      </PopoverContent>
    </Popover>
  );
}
