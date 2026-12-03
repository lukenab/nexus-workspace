import { highlightCss } from "@/lib/note-blocks";
import { marksOf, runsOf, type Style } from "@/lib/note-marks";
import type { TextMark } from "@/types/nexus";

/**
 * The browser side of a text with marks (components/notes/rich-text.tsx): drawing the runs as spans, reading the text and marks back
 * from what is on the page, and moving the caret by character offsets (the same numbers the marks use). Needs a document, so it is
 * checked in the browser rather than by unit tests; the rules are in lib/note-marks.ts.
 */

const flags = ["b", "i", "u"] as const;

/** The text as nodes: a run with a style is a span that says so with data attributes (those are what is read back), plain text is a text node. */
export function buildNodes(text: string, marks: TextMark[] | undefined): Node[] {
  const nodes: Node[] = runsOf(text, marks).map(({ text: part, style }) => {
    if (!style.b && !style.i && !style.u && !style.c && !style.h && !style.z) return document.createTextNode(part);
    const span = document.createElement("span");
    span.textContent = part;
    if (style.b) {
      span.dataset.b = "1";
      span.style.fontWeight = "700";
    }
    if (style.i) {
      span.dataset.i = "1";
      span.style.fontStyle = "italic";
    }
    if (style.u) {
      span.dataset.u = "1";
      span.style.textDecoration = "underline";
    }
    if (style.c) {
      span.dataset.c = style.c;
      span.style.color = style.c;
    }
    if (style.z) {
      span.dataset.z = String(style.z);
      span.style.fontSize = `${style.z}px`;
    }
    if (style.h) {
      span.dataset.h = style.h;
      span.style.backgroundColor = highlightCss(style.h);
    }
    return span;
  });
  // a text that ends with a line break needs something after it for the caret to stand on that last line
  if (text.endsWith("\n")) {
    const pad = document.createElement("br");
    pad.dataset.pad = "1";
    nodes.push(pad);
  }
  return nodes;
}

function styleOfNode(node: Node, root: HTMLElement): Style {
  const style: Style = {};
  for (let el: Element | null = node.parentElement; el && el !== root; el = el.parentElement) {
    const d = (el as HTMLElement).dataset;
    for (const f of flags) if (d?.[f]) style[f] = true;
    if (d?.c && !style.c) style.c = d.c;
    if (d?.h && !style.h) style.h = d.h;
    if (d?.z && !style.z) style.z = Number(d.z);
  }
  return style;
}

/** The text and the marks of what is on the page. Anything the browser added on its own (line breaks as <br>, wrappers) counts for nothing but its text. */
export function readDom(root: HTMLElement): { text: string; marks: TextMark[] } {
  let text = "";
  const styles: Style[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const data = (n as Text).data;
    const style = styleOfNode(n, root);
    text += data;
    for (let i = 0; i < data.length; i++) styles.push(style);
  }
  return { text, marks: marksOf(styles) };
}

/** The selection of the page as character offsets inside `root`, or null when it is not inside it. */
export function getOffsets(root: HTMLElement): { s: number; e: number } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const r = sel.getRangeAt(0);
  if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return null;
  const probe = document.createRange();
  probe.selectNodeContents(root);
  probe.setEnd(r.startContainer, r.startOffset);
  const s = probe.toString().length;
  probe.setEnd(r.endContainer, r.endOffset);
  return { s, e: probe.toString().length };
}

/** The text node and the offset in it for a character offset inside `root` (the end of the last text, or `root` itself when there is none). */
export function locateOffset(root: HTMLElement, offset: number): [Node, number] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let seen = 0;
  let last: Text | null = null;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    if (offset <= seen + t.data.length) return [t, offset - seen];
    seen += t.data.length;
    last = t;
  }
  return last ? [last, last.data.length] : [root, 0];
}

/** Puts the selection (or the caret, when `e` is left out) at these character offsets inside `root`. */
export function setOffsets(root: HTMLElement, s: number, e = s): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  const [sn, so] = locateOffset(root, s);
  const [en, eo] = locateOffset(root, e);
  range.setStart(sn, so);
  range.setEnd(en, eo);
  sel.removeAllRanges();
  sel.addRange(range);
}

/** Where a range starts and ends inside `root`, as character offsets: the part of the range that is in this text (all of it when the range goes on past it). */
export function rangeOffsets(root: HTMLElement, range: Range): { s: number; e: number } {
  const probe = document.createRange();
  probe.selectNodeContents(root);
  const length = probe.toString().length;
  let s = 0;
  let e = length;
  if (root.contains(range.startContainer)) {
    probe.setEnd(range.startContainer, range.startOffset);
    s = probe.toString().length;
  }
  if (root.contains(range.endContainer)) {
    probe.selectNodeContents(root);
    probe.setEnd(range.endContainer, range.endOffset);
    e = probe.toString().length;
  }
  return { s, e };
}

/** The text box of a block of text (a paragraph, heading or quote) by the number of the block, inside the editor. */
export const richOf = (root: ParentNode, i: number): HTMLElement | null => root.querySelector<HTMLElement>(`[data-block="${i}"] > [data-rich]`);

/**
 * The selection of the page as a selection over blocks of the note: from the first block of text it touches to the last, with the character offsets in each. Null when nothing is
 * selected or no text is. A block the selection only touches at its edge (zero characters of it) does not count, so a selection that ends where the next paragraph begins ends in the one before.
 */
export function readBlockRange(root: HTMLElement): { from: { i: number; off: number }; to: { i: number; off: number } } | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const parts = Array.from(root.querySelectorAll<HTMLElement>("[data-block] > [data-rich]"))
    .filter((el) => range.intersectsNode(el))
    .map((el) => ({ i: Number(el.parentElement?.getAttribute("data-block")), ...rangeOffsets(el, range) }))
    .filter((p) => Number.isInteger(p.i) && p.e > p.s);
  if (parts.length === 0) return null;
  const first = parts[0];
  const last = parts[parts.length - 1];
  return { from: { i: first.i, off: first.s }, to: { i: last.i, off: last.e } };
}

/** Selects from a character offset in one block to a character offset in another (or the same) one, the way a drag across the paragraphs would if the browser allowed it. */
export function selectBlockRange(root: ParentNode, from: { i: number; off: number }, to: { i: number; off: number }): boolean {
  const a = richOf(root, from.i);
  const b = richOf(root, to.i);
  const sel = window.getSelection();
  if (!a || !b || !sel) return false;
  const [an, ao] = locateOffset(a, from.off);
  const [bn, bo] = locateOffset(b, to.off);
  sel.setBaseAndExtent(an, ao, bn, bo);
  return true;
}

/** Where a point of the screen is in the text, as the node and offset the caret would have there (a text box of a block of text only: null elsewhere). */
export function caretAtPoint(x: number, y: number): { node: Node; offset: number } | null {
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
  let at: { node: Node; offset: number } | null = null;
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y);
    if (p) at = { node: p.offsetNode, offset: p.offset };
  } else if (doc.caretRangeFromPoint) {
    const r = doc.caretRangeFromPoint(x, y);
    if (r) at = { node: r.startContainer, offset: r.startOffset };
  }
  const el = at && (at.node.nodeType === 1 ? (at.node as Element) : at.node.parentElement);
  return at && el?.closest("[data-block] > [data-rich]") ? at : null;
}

const hostOf = (n: Node | null): HTMLElement | null => (n && (n.nodeType === 1 ? (n as Element) : n.parentElement))?.closest<HTMLElement>("[data-block] > [data-rich]") ?? null;
const px = (v: string) => parseFloat(v) || 0;

/**
 * Shift+arrow keys on a selection that goes over blocks, or at the edge of a block where it would start to. The browser keeps a selection inside the box it began in (and drops the
 * rest when a key extends it), so the end of the selection is moved here: a line up or down (as far across as it was; into the next block at the edge), a character left or right
 * (into the previous or next block at the edge). False when the browser can do it itself: the selection is inside one block and its end is not on the edge.
 */
export function extendSelection(root: ParentNode, key: "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight"): boolean {
  const sel = window.getSelection();
  if (!sel || !sel.focusNode || !sel.anchorNode) return false;
  const host = hostOf(sel.focusNode);
  if (!host) return false;
  const across = hostOf(sel.anchorNode) !== host;
  const hosts = Array.from(root.querySelectorAll<HTMLElement>("[data-block] > [data-rich]"));
  const at = hostOffset(host, sel.focusNode, sel.focusOffset);
  const length = readDom(host).text.length;
  const put = (node: Node, offset: number) => {
    sel.setBaseAndExtent(sel.anchorNode as Node, sel.anchorOffset, node, offset);
    return true;
  };
  const toHost = (h: HTMLElement | undefined, off: number) => {
    if (!h) return false;
    const [node, offset] = locateOffset(h, off === Infinity ? readDom(h).text.length : off);
    return put(node, offset);
  };
  if (key === "ArrowLeft" || key === "ArrowRight") {
    const dir = key === "ArrowLeft" ? -1 : 1;
    if (dir < 0 ? at === 0 : at === length) return toHost(hosts[hosts.indexOf(host) + dir], dir < 0 ? Infinity : 0);
    return across ? toHost(host, at + dir) : false;
  }
  const dir = key === "ArrowUp" ? -1 : 1;
  const probe = document.createRange();
  probe.setStart(sel.focusNode, sel.focusOffset);
  probe.collapse(true);
  const box = host.getBoundingClientRect();
  const cs = getComputedStyle(host);
  const lh = px(cs.lineHeight) || px(cs.fontSize) * 1.4;
  const rect = Array.from(probe.getClientRects())[0];
  const text = readDom(host).text;
  // no rectangle (a caret on an empty line): it is on the edge when there is no line break further that way
  const onEdge = rect
    ? dir > 0
      ? box.bottom - px(cs.paddingBottom) - rect.bottom < lh * 0.75
      : rect.top - (box.top + px(cs.paddingTop)) < lh * 0.75
    : dir > 0
      ? !text.slice(at).includes("\n")
      : !text.slice(0, at).includes("\n");
  if (!across && !onEdge) return false;
  const x = rect ? rect.left : box.left;
  // one line further, as far across: inside the block, or in the block beyond when this is the edge line
  if (rect && !onEdge) {
    const here = caretAtPoint(x, (rect.top + rect.bottom) / 2 + dir * lh);
    if (here && host.contains(here.node)) return put(here.node, here.offset);
  }
  const next = hosts[hosts.indexOf(host) + dir];
  if (!next) return toHost(host, dir < 0 ? 0 : Infinity);
  const nb = next.getBoundingClientRect();
  const ncs = getComputedStyle(next);
  const nlh = px(ncs.lineHeight) || px(ncs.fontSize) * 1.4;
  const y = dir > 0 ? nb.top + px(ncs.paddingTop) + nlh / 2 : nb.bottom - px(ncs.paddingBottom) - nlh / 2;
  const target = caretAtPoint(Math.min(Math.max(x, nb.left + 1), nb.right - 1), y);
  if (target && next.contains(target.node)) return put(target.node, target.offset);
  return toHost(next, dir > 0 ? 0 : Infinity);
}

/** A node and offset of the page as a character offset in a block's text box. */
function hostOffset(host: HTMLElement, node: Node, offset: number): number {
  const probe = document.createRange();
  probe.selectNodeContents(host);
  probe.setEnd(node, offset);
  return probe.toString().length;
}
