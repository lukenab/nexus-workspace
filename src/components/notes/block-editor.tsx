"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { AutoText } from "@/components/notes/auto-text";
import { Icon } from "@/components/icon";
import { TableBlock } from "@/components/notes/table-block";
import { EDITOR_COPY } from "@/config/notes";
import { ICONS } from "@/config/icons";
import { useFocusField } from "@/hooks/use-focus-field";
import { BLOCKS_MAX, BLOCK_TEXT_MAX, CHECK_ITEM_MAX, CHECK_ITEMS_MAX, blockFromText, convertBlock, emptyBlock, formatOf, insertBlock, isEmptyBlock, isFormattable, removeBlock, replaceBlock, toggledKind, withFormat, type BlockKind } from "@/lib/note-blocks";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import type { BlockFormat, Note, NoteBlock } from "@/types/nexus";

/** The look of a block of text that was formatted (the whole block: bold, italic, underline, color, alignment). */
const formatStyle = (b: BlockFormat): CSSProperties => ({
  fontWeight: b.b ? 700 : undefined,
  fontStyle: b.i ? "italic" : undefined,
  textDecoration: b.u ? "underline" : undefined,
  color: b.c,
  textAlign: b.a,
});

/** `focusAt(DRAFT)` is the empty line at the end of the note. */
const DRAFT = -1;
type FocusRequest = { i: number; end: boolean; pos?: number; n: number };
type CheckItems = Extract<NoteBlock, { k: "check" }>["items"];

/**
 * What the person is doing in the text of a note: the block being written (the toolbar changes its kind or its format), what Enter and
 * Backspace do (Enter splits a block, Backspace in an empty one removes it and goes to the one before), and where the focus goes next.
 * The toolbar sits under the whole editor (note-editor.tsx), the blocks above it (BlockEditor), so the two share this.
 */
export function useNoteBlocks(note: Note) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks, draft } = note;
  const [active, setActive] = useState<number | null>(null);
  const [request, setRequest] = useState<FocusRequest | null>(null);
  const focusAt = (i: number, end = false, pos?: number) => setRequest((r) => ({ i, end, pos, n: (r?.n ?? 0) + 1 }));
  const full = blocks.length >= BLOCKS_MAX;
  const current = active !== null ? blocks[active] : undefined;
  /** Formatting works on a paragraph, a heading or a quote, and on the line being typed at the end (it becomes a paragraph). */
  const canFormat = active === null || isFormattable(current);

  const save = (next: NoteBlock[], clearDraft = false) => updateNote(note.id, clearDraft ? { blocks: next, draft: "" } : { blocks: next });
  const insert = (block: NoteBlock, at: number, clearDraft: boolean) => {
    if (full) return;
    save(insertBlock(blocks, at, block), clearDraft);
    setActive(at);
    focusAt(at, block.k !== "table");
  };

  /** The buttons of the toolbar: heading, checklist, quote and code turn the block being written into that kind (again: back to a paragraph); a table goes after it. */
  const choose = (kind: BlockKind) => {
    if (kind === "table") return insert(emptyBlock("table"), active === null ? blocks.length : Math.min(active + 1, blocks.length), false);
    if (active !== null && current && current.k !== "table") {
      save(replaceBlock(blocks, active, toggledKind(current, kind)));
      focusAt(active, true);
      return;
    }
    const fromDraft = active === null && draft.trim() !== "";
    const block = convertBlock({ k: "p", text: fromDraft ? draft.replace(/\s+$/, "") : "" }, kind);
    insert(block, active === null ? blocks.length : Math.min(active + 1, blocks.length), fromDraft);
  };

  const format = (key: keyof BlockFormat, value: BlockFormat[keyof BlockFormat] | undefined) => {
    if (active !== null) {
      if (!isFormattable(current)) return;
      save(replaceBlock(blocks, active, withFormat(current, key, value as never)));
      return;
    }
    const parsed = blockFromText(draft);
    const base: NoteBlock = parsed && isFormattable(parsed) ? parsed : { k: "p", text: draft.replace(/\s+$/, "") };
    insert(withFormat(base, key, value as never), blocks.length, true);
  };

  const removeAt = (i: number) => {
    save(removeBlock(blocks, i));
    if (blocks.length <= 1) focusAt(DRAFT);
    else focusAt(Math.max(0, i - 1), i > 0);
  };

  /** Enter in a paragraph, heading or quote: what is after the caret goes to a new paragraph below (which keeps the format of a paragraph). */
  const split = (i: number, before: string, after: string) => {
    const block = blocks[i];
    if (full || !isFormattable(block)) return;
    const next: NoteBlock = { k: "p", text: after, ...(block.k === "p" ? formatOf(block) : {}) };
    save(insertBlock(replaceBlock(blocks, i, { ...block, text: before }), i + 1, next));
    focusAt(i + 1);
  };

  /** Backspace at the very start of a paragraph, heading or quote: its text joins the block before (when that is one of the three too). */
  const joinPrevious = (i: number) => {
    const before = blocks[i - 1];
    const block = blocks[i];
    if (i === 0 || !isFormattable(before) || !isFormattable(block)) return false;
    save(removeBlock(replaceBlock(blocks, i - 1, { ...before, text: before.text + block.text }), i));
    focusAt(i - 1, false, before.text.length);
    return true;
  };

  /** Enter on the empty last item of a checklist: the item goes, and a paragraph starts below the list. */
  const exitList = (i: number, items: CheckItems) => {
    if (full) return;
    save(insertBlock(replaceBlock(blocks, i, { k: "check", items }), i + 1, emptyBlock("p")));
    focusAt(i + 1);
  };

  return { active, setActive, current, canFormat, request, focusAt, choose, format, removeAt, split, joinPrevious, exitList };
}

/** The text of a note, block by block, each one editable in place, and an empty line at the end to keep writing. There is no frame and no button on a block. */
export function BlockEditor({ note, editing }: { note: Note; editing: ReturnType<typeof useNoteBlocks> }) {
  const updateNote = useNotes((s) => s.updateNote);
  const { blocks, draft } = note;
  const { request, setActive, removeAt, split, joinPrevious, exitList, focusAt } = editing;
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!request) return;
    const box = root.current;
    if (!box) return;
    let field: HTMLTextAreaElement | undefined | null;
    if (request.i === DRAFT) field = box.querySelector<HTMLTextAreaElement>("#nx-ed-draft");
    else {
      const fields = box.querySelectorAll<HTMLTextAreaElement>(`[data-block="${request.i}"] textarea`);
      field = request.end ? fields[fields.length - 1] : fields[0];
    }
    if (!field) return;
    field.focus();
    const at = request.pos ?? (request.end ? field.value.length : 0);
    field.setSelectionRange(at, at);
  }, [request]);

  const commitDraft = () => {
    const block = blockFromText(draft);
    if (!block) {
      if (draft) updateNote(note.id, { draft: "" });
      return;
    }
    if (blocks.length >= BLOCKS_MAX) return;
    updateNote(note.id, { blocks: [...blocks, block], draft: "" });
  };

  const setBlocks = (next: NoteBlock[]) => updateNote(note.id, { blocks: next });

  const onTextKey = (i: number, block: Extract<NoteBlock, { text: string }>) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.currentTarget;
    if (e.key === "Backspace" && el.value === "") {
      e.preventDefault();
      removeAt(i);
    } else if (e.key === "Backspace" && el.selectionStart === 0 && el.selectionEnd === 0) {
      if (joinPrevious(i)) e.preventDefault();
    } else if (e.key === "Enter" && !e.shiftKey && block.k !== "code") {
      e.preventDefault();
      split(i, el.value.slice(0, el.selectionStart), el.value.slice(el.selectionEnd));
    }
  };

  return (
    <div ref={root} className="flex flex-1 flex-col text-[15.5px] leading-[1.65]">
      {blocks.map((block, i) => (
        <div key={i} data-block={i} className="py-0.5" onFocusCapture={() => setActive(i)}>
          {block.k === "check" ? (
            <CheckBlock block={block} onChange={(next) => setBlocks(replaceBlock(blocks, i, next))} onRemove={() => removeAt(i)} onExit={(items) => exitList(i, items)} />
          ) : block.k === "table" ? (
            <TableBlock rows={block.rows} onChange={(rows) => setBlocks(replaceBlock(blocks, i, { k: "table", rows }))} onRemove={() => removeAt(i)} />
          ) : (
            <AutoText
              value={block.text}
              maxLength={BLOCK_TEXT_MAX}
              aria-label={EDITOR_COPY.blockLabel[block.k]}
              onChange={(e) => setBlocks(replaceBlock(blocks, i, { ...block, text: e.target.value }))}
              onKeyDown={onTextKey(i, block)}
              onBlur={(e) => isEmptyBlock(block) && !e.relatedTarget && setBlocks(removeBlock(blocks, i))}
              style={block.k === "code" ? undefined : formatStyle(block)}
              className={cn(
                block.k === "h" && "mt-1.5 text-[21px] leading-snug font-extrabold",
                block.k === "quote" && "border-l-[3px] border-accent py-1 pl-4 text-muted",
                block.k === "code" && "rounded-xl bg-code-bg px-4 py-3.5 font-mono text-[13.5px] leading-[1.55]",
              )}
            />
          )}
        </div>
      ))}

      <div className="flex flex-1 flex-col py-0.5" onFocusCapture={() => setActive(null)}>
        <label htmlFor="nx-ed-draft" className="sr-only">
          {EDITOR_COPY.draftLabel}
        </label>
        <AutoText
          id="nx-ed-draft"
          value={draft}
          maxLength={BLOCK_TEXT_MAX}
          onChange={(e) => updateNote(note.id, { draft: e.target.value })}
          onBlur={commitDraft}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commitDraft();
            } else if (e.key === "Backspace" && draft === "" && blocks.length > 0) {
              e.preventDefault();
              focusAt(blocks.length - 1, true);
            }
          }}
          className="min-h-40 flex-1"
        />
      </div>
    </div>
  );
}

type CheckProps = { block: Extract<NoteBlock, { k: "check" }>; onChange: (next: NoteBlock) => void; onRemove: () => void; onExit: (items: CheckItems) => void };

/** A checklist: items are ticked with the box, written in place, added with Enter and removed with Backspace on an empty one (the last one takes the list with it). */
function CheckBlock({ block, onChange, onRemove, onExit }: CheckProps) {
  const { items } = block;
  const list = useRef<HTMLUListElement>(null);
  const focusField = useFocusField(list);
  const set = (next: CheckItems) => onChange({ k: "check", items: next });

  const onKey = (i: number, text: string) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (text.trim() === "" && i === items.length - 1) return items.length === 1 ? onRemove() : onExit(items.filter((_, j) => j !== i));
      if (items.length >= CHECK_ITEMS_MAX) return;
      set([...items.slice(0, i + 1), { t: "", done: false }, ...items.slice(i + 1)]);
      focusField(i + 1);
    } else if (e.key === "Backspace" && text === "") {
      e.preventDefault();
      if (items.length === 1) return onRemove();
      set(items.filter((_, j) => j !== i));
      focusField(Math.max(0, i - 1), true);
    }
  };

  return (
    <ul ref={list} className="m-0 flex list-none flex-col gap-0.5 p-0">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2.5">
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
            aria-label={EDITOR_COPY.itemLabel}
            onChange={(e) => set(items.map((it, j) => (j === i ? { ...it, t: e.target.value } : it)))}
            onKeyDown={onKey(i, item.t)}
            className={cn("py-1", item.done && "line-through opacity-60")}
          />
        </li>
      ))}
    </ul>
  );
}
