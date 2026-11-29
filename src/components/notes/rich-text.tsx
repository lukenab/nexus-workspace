"use client";

import { useLayoutEffect, useRef, type ClipboardEvent, type CompositionEvent, type CSSProperties, type FocusEvent, type FormEvent, type KeyboardEvent } from "react";
import { buildNodes, getOffsets, readDom, setOffsets } from "@/lib/rich-dom";
import { normalizeMarks, runsOf, spliceText, type TextBlock } from "@/lib/note-marks";
import { cn } from "@/lib/utils";

type Props = {
  block: TextBlock;
  label: string;
  maxLength: number;
  /** The block after an edit; `caret` is where the caret goes (a paste or a line break moves it). */
  onChange: (next: TextBlock, caret?: number) => void;
  /** Enter on a phone keyboard, which does not send the key (the keyboard of a computer is handled by onKeyDown). */
  onEnter?: (at: { s: number; e: number }) => void;
  /** Enter makes a line break inside the text (a table cell) instead of being left to `onKeyDown` (a new block). */
  enterBreaks?: boolean;
  /** What is pasted, before it is put in as text: true when something else took it (a table cell given data from a spreadsheet). */
  onPasteText?: (text: string) => boolean;
  /** Which cell of a table this is ("row,col"), so the toolbar and the caret can find it. */
  cell?: string;
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void;
  onBlur?: (e: FocusEvent<HTMLDivElement>) => void;
  style?: CSSProperties;
  className?: string;
};

const keyOf = (text: string, marks: Parameters<typeof runsOf>[1]) => JSON.stringify(runsOf(text, marks));

/**
 * The text of a paragraph, heading or quote, where part of it can be bold, italic, underlined or colored. It is a box that can be edited
 * (plain text only: what is pasted or dropped loses its formatting) whose spans come from the block's `marks`; every edit is read back
 * as text and marks (lib/rich-dom.ts) and given to `onChange`. The page is only drawn again when it differs from the block (a format,
 * going back, a joined block), and then the selection is put back where it was, never while a word is being composed with an input method.
 */
export function RichText({ block, label, maxLength, onChange, onEnter, enterBreaks, onPasteText, cell, onKeyDown, onBlur, style, className }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const composing = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || composing.current) return;
    const marks = normalizeMarks(block.marks, block.text.length);
    const now = readDom(el);
    const padded = !block.text.endsWith("\n") || el.querySelector("br[data-pad]") !== null;
    if (padded && keyOf(now.text, now.marks) === keyOf(block.text, marks)) return;
    const keep = document.activeElement === el ? getOffsets(el) : null;
    el.replaceChildren(...buildNodes(block.text, marks));
    if (keep) setOffsets(el, Math.min(keep.s, block.text.length), Math.min(keep.e, block.text.length));
  }, [block.text, block.marks]);

  const read = (el: HTMLDivElement) => {
    const { text, marks } = readDom(el);
    if (keyOf(text, marks) === keyOf(block.text, normalizeMarks(block.marks, block.text.length))) return;
    const next: TextBlock = { ...block, text };
    if (marks.length > 0) next.marks = marks;
    else delete next.marks;
    onChange(next);
  };

  const insert = (el: HTMLDivElement, inserted: string) => {
    const at = getOffsets(el) ?? { s: block.text.length, e: block.text.length };
    const room = maxLength - (block.text.length - (at.e - at.s));
    if (room <= 0) return;
    const part = inserted.slice(0, room);
    onChange(spliceText(block, at.s, at.e, part), at.s + part.length);
  };

  const onInput = (e: FormEvent<HTMLDivElement>) => {
    if (!composing.current) read(e.currentTarget);
  };
  const onCompositionEnd = (e: CompositionEvent<HTMLDivElement>) => {
    composing.current = false;
    read(e.currentTarget);
  };
  const onPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    if (!onPasteText?.(text)) insert(e.currentTarget, text);
  };

  return (
    <div
      ref={ref}
      role="textbox"
      aria-multiline="true"
      aria-label={label}
      data-rich=""
      data-cell={cell}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      onInput={onInput}
      onCompositionStart={() => (composing.current = true)}
      onCompositionEnd={onCompositionEnd}
      onPaste={onPaste}
      onDrop={(e) => e.preventDefault()}
      onBeforeInput={(e) => {
        const type = (e.nativeEvent as InputEvent).inputType;
        if (type === "insertParagraph" && enterBreaks) {
          e.preventDefault();
          insert(e.currentTarget, "\n");
        } else if (type === "insertParagraph" && onEnter) {
          e.preventDefault();
          onEnter(getOffsets(e.currentTarget) ?? { s: block.text.length, e: block.text.length });
        } else if (type === "insertLineBreak") {
          e.preventDefault();
          insert(e.currentTarget, "\n");
        } else if (type === "historyUndo" || type === "historyRedo") e.preventDefault(); // the note has its own (hooks/use-note-history.ts)
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.shiftKey || enterBreaks) && !e.nativeEvent.isComposing) {
          e.preventDefault();
          insert(e.currentTarget, "\n");
          return;
        }
        onKeyDown?.(e);
      }}
      onBlur={onBlur}
      style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...style }}
      className={cn("block min-h-[1.65em] w-full border-0 bg-transparent p-0 text-ink outline-none focus-visible:outline-none", className)}
    />
  );
}
