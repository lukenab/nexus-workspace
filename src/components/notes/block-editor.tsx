"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { AutoText } from "@/components/notes/auto-text";
import { Icon } from "@/components/icon";
import { TableBlock } from "@/components/notes/table-block";
import { EDITOR_COPY, NOTE_ICONS } from "@/config/notes";
import { ICONS } from "@/config/icons";
import { BLOCKS_MAX, BLOCK_TEXT_MAX, CHECK_ITEM_MAX, CHECK_ITEMS_MAX, blockFromText, emptyBlock, insertBlock, isEmptyBlock, isFormattable, moveBlock, removeBlock, replaceBlock, withFormat, type BlockKind } from "@/lib/note-blocks";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import type { BlockFormat, Note, NoteBlock } from "@/types/nexus";

const TOOL = "grid size-7 place-items-center rounded-md border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink disabled:opacity-30";

/** The look of a block of text that was formatted (the whole block: bold, italic, underline, color, alignment). */
const formatStyle = (b: BlockFormat): CSSProperties => ({
  fontWeight: b.b ? 700 : undefined,
  fontStyle: b.i ? "italic" : undefined,
  textDecoration: b.u ? "underline" : undefined,
  color: b.c,
  textAlign: b.a,
});

/**
 * What the person is doing in the text of a note: the block being edited (the toolbar formats it, and a new block goes right after
 * it), the block that was just added (it takes the focus), and the things the toolbar does. The toolbar itself sits above the whole
 * editor (note-editor.tsx), the blocks below it (BlockEditor), so the two share this.
 */
export function useNoteBlocks(note: Note) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks } = note;
  const [fresh, setFresh] = useState<number | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const setBlocks = (next: NoteBlock[]) => updateNote(note.id, { blocks: next });
  const current = active !== null ? blocks[active] : undefined;

  const add = (kind: BlockKind) => {
    if (blocks.length >= BLOCKS_MAX) return;
    const at = active !== null && active < blocks.length ? active + 1 : blocks.length;
    setBlocks(insertBlock(blocks, at, emptyBlock(kind)));
    setFresh(at);
    setActive(at);
  };
  const format = (key: keyof BlockFormat, value: BlockFormat[keyof BlockFormat] | undefined) => {
    if (active === null || !isFormattable(blocks[active])) return;
    setBlocks(replaceBlock(blocks, active, withFormat(blocks[active], key, value as never)));
  };
  return { fresh, active, setActive, current, add, format, setBlocks };
}

/** The text of a note, block by block, each one editable in place. The block being edited is shown by its own background, not by a frame. */
export function BlockEditor({ note, editing }: { note: Note; editing: ReturnType<typeof useNoteBlocks> }) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks, draft } = note;
  const { fresh, setActive, setBlocks } = editing;

  const commitDraft = () => {
    const block = blockFromText(draft);
    if (!block) {
      if (draft) updateNote(note.id, { draft: "" });
      return;
    }
    if (blocks.length >= BLOCKS_MAX) return;
    updateNote(note.id, { blocks: [...blocks, block], draft: "" });
  };

  return (
    <div className="flex flex-col gap-1 text-[15.5px] leading-[1.65]">
      {blocks.map((block, i) => (
        <Shell
          key={i}
          label={EDITOR_COPY.blockLabel[block.k]}
          first={i === 0}
          last={i === blocks.length - 1}
          onFocus={() => setActive(i)}
          onMove={(step) => {
            setBlocks(moveBlock(blocks, i, step));
            setActive(i + step);
          }}
          onRemove={() => {
            setBlocks(removeBlock(blocks, i));
            setActive(null);
          }}
        >
          {block.k === "check" ? (
            <CheckBlock block={block} onChange={(next) => setBlocks(replaceBlock(blocks, i, next))} onEmpty={() => setBlocks(removeBlock(blocks, i))} focusFirst={fresh === i} />
          ) : block.k === "table" ? (
            <TableBlock rows={block.rows} onChange={(rows) => setBlocks(replaceBlock(blocks, i, { k: "table", rows }))} focusFirst={fresh === i} />
          ) : (
            <AutoText
              value={block.text}
              maxLength={BLOCK_TEXT_MAX}
              autoFocus={fresh === i}
              aria-label={EDITOR_COPY.blockLabel[block.k]}
              onChange={(e) => setBlocks(replaceBlock(blocks, i, { ...block, text: e.target.value }))}
              onBlur={() => isEmptyBlock(block) && setBlocks(removeBlock(blocks, i))}
              style={block.k === "code" ? undefined : formatStyle(block)}
              className={cn(
                block.k === "h" && "mt-1.5 text-[21px] leading-snug font-extrabold",
                block.k === "quote" && "border-l-[3px] border-accent py-1 pl-4 text-muted",
                block.k === "code" && "rounded-xl bg-code-bg px-4 py-3.5 font-mono text-[13.5px] leading-[1.55]",
              )}
            />
          )}
        </Shell>
      ))}

      <div className="-mx-2.5 rounded-xl px-2.5 py-1 focus-within:bg-hover" onFocusCapture={() => setActive(null)}>
        <label htmlFor="nx-ed-draft" className="sr-only">
          {EDITOR_COPY.draftLabel}
        </label>
        <AutoText
          id="nx-ed-draft"
          value={draft}
          maxLength={BLOCK_TEXT_MAX}
          placeholder={EDITOR_COPY.draftPlaceholder}
          onChange={(e) => updateNote(note.id, { draft: e.target.value })}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            commitDraft();
          }}
          className="min-h-[3.2rem]"
        />
      </div>
    </div>
  );
}

/** One block with its little toolbar (move up, move down, remove), shown while the pointer is over it or it is being edited. */
function Shell({ children, label, first, last, onFocus, onMove, onRemove }: { children: ReactNode; label: string; first: boolean; last: boolean; onFocus: () => void; onMove: (step: -1 | 1) => void; onRemove: () => void }) {
  return (
    <div className="group relative -mx-2.5 rounded-xl px-2.5 py-1 focus-within:bg-hover" onFocusCapture={onFocus}>
      {children}
      <div
        role="toolbar"
        aria-label={`${EDITOR_COPY.toolsFor}: ${label}`}
        className="absolute top-1 right-1 flex gap-0.5 rounded-lg border border-card-line bg-card px-0.5 py-0.5 opacity-0 shadow-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none"
      >
        <button type="button" disabled={first} onClick={() => onMove(-1)} aria-label={`${EDITOR_COPY.moveUp}: ${label}`} title={EDITOR_COPY.moveUp} className={TOOL}>
          <Icon d={NOTE_ICONS.up} size={15} />
        </button>
        <button type="button" disabled={last} onClick={() => onMove(1)} aria-label={`${EDITOR_COPY.moveDown}: ${label}`} title={EDITOR_COPY.moveDown} className={TOOL}>
          <Icon d={NOTE_ICONS.down} size={15} />
        </button>
        <button type="button" onClick={onRemove} aria-label={`${EDITOR_COPY.removeBlock}: ${label}`} title={EDITOR_COPY.removeBlock} className={TOOL}>
          <Icon d={NOTE_ICONS.trash} size={15} />
        </button>
      </div>
    </div>
  );
}

type CheckProps = { block: Extract<NoteBlock, { k: "check" }>; onChange: (next: NoteBlock) => void; onEmpty: () => void; focusFirst: boolean };

/** A checklist whose items can be ticked, written, added (Enter) and removed (Backspace on an empty one). */
function CheckBlock({ block, onChange, onEmpty, focusFirst }: CheckProps) {
  const { items } = block;
  const [fresh, setFresh] = useState<number | null>(focusFirst ? 0 : null);
  const set = (next: typeof items) => onChange({ k: "check", items: next });
  const drop = (i: number) => (items.length <= 1 ? onEmpty() : set(items.filter((_, j) => j !== i)));

  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {items.map((item, i) => (
        <li key={i} className="group/item flex items-start gap-2.5">
          <button
            type="button"
            role="checkbox"
            aria-checked={item.done}
            aria-label={item.t || EDITOR_COPY.itemLabel}
            data-checked={item.done}
            onClick={() => set(items.map((it, j) => (j === i ? { ...it, done: !it.done } : it)))}
            className="group mt-[7px] grid size-[18px] shrink-0 place-items-center rounded-[5px] border-2 border-soft bg-transparent p-0 data-[checked=true]:border-accent data-[checked=true]:bg-accent"
          >
            <Icon d={ICONS.check} size={11} strokeWidth={3.5} className="text-white opacity-0 group-data-[checked=true]:opacity-100" />
          </button>
          <AutoText
            value={item.t}
            maxLength={CHECK_ITEM_MAX}
            autoFocus={fresh === i}
            aria-label={EDITOR_COPY.itemLabel}
            onChange={(e) => set(items.map((it, j) => (j === i ? { ...it, t: e.target.value } : it)))}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Enter") {
                e.preventDefault();
                if (item.t.trim() === "") return drop(i);
                if (items.length >= CHECK_ITEMS_MAX) return;
                set([...items.slice(0, i + 1), { t: "", done: false }, ...items.slice(i + 1)]);
                setFresh(i + 1);
              } else if (e.key === "Backspace" && item.t === "") {
                e.preventDefault();
                drop(i);
                setFresh(Math.max(0, i - 1));
              }
            }}
            className={cn("py-1", item.done && "line-through opacity-60")}
          />
          <button
            type="button"
            onClick={() => drop(i)}
            aria-label={EDITOR_COPY.removeItem}
            title={EDITOR_COPY.removeItem}
            className={cn(TOOL, "mt-0.5 opacity-0 group-focus-within/item:opacity-100 group-hover/item:opacity-100")}
          >
            <Icon d={NOTE_ICONS.trash} size={14} />
          </button>
        </li>
      ))}
      {items.length < CHECK_ITEMS_MAX && (
        <li>
          <button
            type="button"
            onClick={() => {
              set([...items, { t: "", done: false }]);
              setFresh(items.length);
            }}
            className="ml-7 inline-flex min-h-8 items-center gap-1 rounded-lg border-0 bg-transparent px-1 text-[13px] font-semibold text-muted hover:text-ink"
          >
            <Icon d={NOTE_ICONS.plus} size={13} strokeWidth={2.2} />
            {EDITOR_COPY.addItem}
          </button>
        </li>
      )}
    </ul>
  );
}
