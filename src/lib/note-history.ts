import type { NoteBlock } from "@/types/nexus";

/** What Ctrl+Z goes back to: the whole text of a note as it was. */
export type Snapshot = { title: string; draft: string; blocks: NoteBlock[] };

export type History = {
  past: Snapshot[];
  present: Snapshot;
  future: Snapshot[];
  /** When the last step was recorded, and what kind of change it was (typing in one place goes on in the same step). */
  at: number;
  kind: string;
};

/** Steps kept to go back through. */
export const HISTORY_MAX = 100;
/** Typing in the same place within this many milliseconds of the last key is one step. */
export const HISTORY_GAP_MS = 1000;

export const startHistory = (present: Snapshot): History => ({ past: [], present, future: [], at: 0, kind: "other" });

const sameBlocks = (a: NoteBlock[], b: NoteBlock[]) => a === b || JSON.stringify(a) === JSON.stringify(b);
const sameSnapshot = (a: Snapshot, b: Snapshot) => a.title === b.title && a.draft === b.draft && sameBlocks(a.blocks, b.blocks);

/**
 * What kind of change took `a` to `b`: "title" or "draft" when only that changed, "block:i" when only the text of one block (one item
 * of a checklist, one cell of a table) changed, which is typing; anything else (a format, a block added or turned into another kind,
 * a column added) is "other" and always a step of its own.
 */
export function changeKind(a: Snapshot, b: Snapshot): string {
  const blocksSame = sameBlocks(a.blocks, b.blocks);
  if (blocksSame && a.draft === b.draft) return a.title !== b.title ? "title" : "other";
  if (blocksSame && a.title === b.title) return "draft";
  if (a.draft !== b.draft || a.title !== b.title || a.blocks.length !== b.blocks.length) return "other";
  const changed = a.blocks.map((x, i) => (JSON.stringify(x) === JSON.stringify(b.blocks[i]) ? -1 : i)).filter((i) => i >= 0);
  if (changed.length !== 1) return "other";
  const [i] = changed;
  const x = a.blocks[i];
  const y = b.blocks[i];
  if (x.k !== y.k) return "other";
  if ((x.k === "p" || x.k === "h" || x.k === "quote") && (y.k === "p" || y.k === "h" || y.k === "quote")) return x.text !== y.text && x.a === y.a ? `block:${i}` : "other";
  if (x.k === "code" && y.k === "code") return x.text !== y.text ? `block:${i}` : "other";
  if (x.k === "check" && y.k === "check") {
    const edited = x.items.length === y.items.length && x.items.every((it, j) => it.done === y.items[j].done) && x.items.filter((it, j) => it.t !== y.items[j].t).length === 1;
    return edited ? `block:${i}` : "other";
  }
  if (x.k === "table" && y.k === "table") {
    const same = x.rows.length === y.rows.length && x.rows.every((row, r) => row.length === y.rows[r].length) && JSON.stringify(x.widths) === JSON.stringify(y.widths);
    const cells = same ? x.rows.flatMap((row, r) => row.filter((cell, c) => cell !== y.rows[r][c])).length : 0;
    return cells === 1 ? `block:${i}` : "other";
  }
  return "other";
}

/** The note changed to `next` at time `now`: a new step, or the same step when it is typing in the same place as a moment ago. Nothing changed: the same history. */
export function record(h: History, next: Snapshot, now: number): History {
  if (sameSnapshot(h.present, next)) return h;
  const kind = changeKind(h.present, next);
  const together = kind !== "other" && kind === h.kind && now - h.at < HISTORY_GAP_MS && h.past.length > 0;
  const past = together ? h.past : [...h.past, h.present].slice(-HISTORY_MAX);
  return { past, present: next, future: [], at: now, kind };
}

export const canUndo = (h: History) => h.past.length > 0;
export const canRedo = (h: History) => h.future.length > 0;

/** Back one step (the next change starts a step of its own). */
export function undo(h: History): History {
  const before = h.past[h.past.length - 1];
  if (!before) return h;
  return { past: h.past.slice(0, -1), present: before, future: [h.present, ...h.future], at: 0, kind: "other" };
}

export function redo(h: History): History {
  const [after, ...rest] = h.future;
  if (!after) return h;
  return { past: [...h.past, h.present], present: after, future: rest, at: 0, kind: "other" };
}

/** The first place two snapshots differ, for putting the caret there after going back: a block index, -1 for the "Viết tiếp" line, null for the title or nothing. */
export function firstDifference(a: Snapshot, b: Snapshot): number | null {
  const n = Math.max(a.blocks.length, b.blocks.length);
  for (let i = 0; i < n; i++) if (JSON.stringify(a.blocks[i]) !== JSON.stringify(b.blocks[i])) return Math.min(i, b.blocks.length - 1) < 0 ? -1 : Math.min(i, b.blocks.length - 1);
  return a.draft !== b.draft ? -1 : null;
}
