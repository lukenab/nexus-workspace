import type { NoteBlock } from "@/types/nexus";

/** The kinds of block a person can add to a note. */
export type BlockKind = NoteBlock["k"];

/** An empty block of a kind (a checklist starts with one empty item). */
export const emptyBlock = (kind: BlockKind): NoteBlock => (kind === "check" ? { k: "check", items: [{ t: "", done: false }] } : { k: kind, text: "" });

/** A block is empty when it has no text (a checklist: no item with text). */
export const isEmptyBlock = (b: NoteBlock): boolean => (b.k === "check" ? b.items.every((i) => i.t.trim() === "") : b.text.trim() === "");

const ITEM = /^\s*(?:-\s*)?\[( |x|X)?\]\s?(.*)$/;

/**
 * Turns what was typed in "Viết tiếp…" into a block: `# ` a heading, `> ` a quote, a fenced ``` text a code block, lines that
 * start with `[] ` (or `- [ ] `, `[x] `) a checklist, anything else a paragraph. null when there is nothing but spaces.
 */
export function blockFromText(raw: string): NoteBlock | null {
  const text = raw.replace(/\s+$/, "");
  if (!text.trim()) return null;
  const fence = /^```[^\n]*\n?([\s\S]*?)\n?```?$/.exec(text.trim());
  if (text.trim().startsWith("```") && fence) return { k: "code", text: fence[1] };
  const heading = /^#{1,6}\s+(.*)$/.exec(text);
  if (heading && !text.includes("\n")) return { k: "h", text: heading[1].trim() };
  const quote = /^>\s?(.*)$/.exec(text);
  if (quote && !text.includes("\n")) return { k: "quote", text: quote[1].trim() };
  const lines = text.split("\n").filter((l) => l.trim() !== "");
  const items = lines.map((l) => ITEM.exec(l));
  if (lines.length > 0 && items.every((m) => m !== null)) return { k: "check", items: items.map((m) => ({ t: (m as RegExpExecArray)[2].trim(), done: (m as RegExpExecArray)[1]?.toLowerCase() === "x" })) };
  return { k: "p", text };
}

export const replaceBlock = (blocks: NoteBlock[], index: number, block: NoteBlock): NoteBlock[] => blocks.map((b, i) => (i === index ? block : b));
export const removeBlock = (blocks: NoteBlock[], index: number): NoteBlock[] => blocks.filter((_, i) => i !== index);
export const insertBlock = (blocks: NoteBlock[], index: number, block: NoteBlock): NoteBlock[] => [...blocks.slice(0, index), block, ...blocks.slice(index)];

/** Moves a block one place up (-1) or down (1); the same list when it is already at that end. */
export function moveBlock(blocks: NoteBlock[], index: number, step: -1 | 1): NoteBlock[] {
  const to = index + step;
  if (index < 0 || index >= blocks.length || to < 0 || to >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

/** The limits the server keeps (lib/api/note-schemas.ts), so the editor never builds a note the server would refuse. */
export const BLOCK_TEXT_MAX = 20_000;
export const CHECK_ITEM_MAX = 300;
export const CHECK_ITEMS_MAX = 200;
export const BLOCKS_MAX = 500;
