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

/** Puts the selection (or the caret, when `e` is left out) at these character offsets inside `root`. */
export function setOffsets(root: HTMLElement, s: number, e = s): void {
  const sel = window.getSelection();
  if (!sel) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const texts: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);
  const locate = (offset: number): [Node, number] => {
    let seen = 0;
    for (const t of texts) {
      if (offset <= seen + t.data.length) return [t, offset - seen];
      seen += t.data.length;
    }
    const last = texts[texts.length - 1];
    return last ? [last, last.data.length] : [root, 0];
  };
  const range = document.createRange();
  const [sn, so] = locate(s);
  const [en, eo] = locate(e);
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
