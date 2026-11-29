import { getOffsets, readDom, setOffsets } from "@/lib/rich-dom";

/**
 * Moving the caret between the text boxes of a note with the arrow keys Up and Down: whether the caret is on the first or the last line
 * of the box it is in (so the browser may move it inside the box, and only at the edge does it go to the next one), where it is across
 * (so it lands under or over the same place), and putting it into another box at such a place. Both kinds of box are handled: a text
 * area (the code, a checklist item, the "Viết tiếp" line), and a text with marks (`[data-rich]`, components/notes/rich-text.tsx).
 * Needs a document and real layout, so it is checked in the browser.
 */

export type Field = HTMLTextAreaElement | HTMLElement;
export const isArea = (f: Element): f is HTMLTextAreaElement => f instanceof HTMLTextAreaElement;

const px = (v: string) => parseFloat(v) || 0;
const lineHeightOf = (el: HTMLElement) => {
  const cs = getComputedStyle(el);
  return px(cs.lineHeight) || px(cs.fontSize) * 1.4;
};

/** A copy of a text area that is not shown, to ask where the character at an offset is drawn (the browser has no call for it). */
function mirrorOf(area: HTMLTextAreaElement) {
  const cs = getComputedStyle(area);
  const box = document.createElement("div");
  const props = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "fontVariant", "letterSpacing", "wordSpacing", "textTransform", "textIndent", "lineHeight", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "boxSizing", "tabSize", "wordBreak", "overflowWrap"] as const;
  for (const p of props) box.style[p] = cs[p];
  Object.assign(box.style, { position: "absolute", visibility: "hidden", top: "0", left: "-9999px", whiteSpace: "pre-wrap", width: `${area.getBoundingClientRect().width}px`, borderStyle: "solid", borderColor: "transparent" });
  const before = document.createTextNode("");
  const marker = document.createElement("span");
  marker.textContent = "​";
  const after = document.createTextNode("");
  box.append(before, marker, after);
  document.body.append(box);
  return {
    /** Where the caret would be at this offset, from the top left of the box. */
    at(offset: number) {
      before.data = area.value.slice(0, offset);
      after.data = area.value.slice(offset);
      return { top: marker.offsetTop, left: marker.offsetLeft };
    },
    done: () => box.remove(),
  };
}

const MAX_SCAN = 4000;

/** Whether the caret is on the first and on the last line of the box, and how far across it is (in pixels from the left of the window). Null when something is selected. */
export function caretLine(field: Field): { first: boolean; last: boolean; x: number } | null {
  if (isArea(field)) {
    if (field.selectionStart !== field.selectionEnd) return null;
    const m = mirrorOf(field);
    try {
      const here = m.at(field.selectionStart);
      return { first: here.top === m.at(0).top, last: here.top === m.at(field.value.length).top, x: field.getBoundingClientRect().left + here.left };
    } finally {
      m.done();
    }
  }
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const rect = Array.from(range.getClientRects())[0];
  const at = getOffsets(field);
  const text = readDom(field).text;
  if (!rect || rect.height === 0) {
    // no rectangle for a caret on an empty line: judge by the line breaks of the text
    const box = field.getBoundingClientRect();
    return { first: !text.slice(0, at?.s ?? 0).includes("\n"), last: !text.slice(at?.e ?? 0).includes("\n"), x: box.left };
  }
  const cs = getComputedStyle(field);
  const box = field.getBoundingClientRect();
  const lh = lineHeightOf(field);
  return {
    first: rect.top - (box.top + px(cs.paddingTop)) < lh * 0.75,
    last: box.bottom - px(cs.paddingBottom) - rect.bottom < lh * 0.75,
    x: rect.left,
  };
}

/** Puts the caret in the box, on its first or last line, as near as it can to this place across. */
export function placeCaret(field: Field, x: number, edge: "first" | "last"): void {
  field.focus();
  if (isArea(field)) {
    const len = field.value.length;
    const m = mirrorOf(field);
    try {
      const left = field.getBoundingClientRect().left;
      const line = m.at(edge === "first" ? 0 : len).top;
      let best = edge === "first" ? 0 : len;
      let gap = Infinity;
      const step = edge === "first" ? 1 : -1;
      for (let k = edge === "first" ? 0 : len, n = 0; k >= 0 && k <= len && n < MAX_SCAN; k += step, n++) {
        const here = m.at(k);
        if (here.top !== line) break;
        const d = Math.abs(left + here.left - x);
        if (d < gap) {
          gap = d;
          best = k;
        }
      }
      field.setSelectionRange(best, best);
    } finally {
      m.done();
    }
    return;
  }
  const box = field.getBoundingClientRect();
  const cs = getComputedStyle(field);
  const lh = lineHeightOf(field);
  const y = edge === "first" ? box.top + px(cs.paddingTop) + lh / 2 : box.bottom - px(cs.paddingBottom) - lh / 2;
  const cx = Math.min(Math.max(x, box.left + 1), box.right - 1);
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
  let node: Node | null = null;
  let offset = 0;
  const range = document.caretRangeFromPoint?.(cx, y);
  if (range) {
    node = range.startContainer;
    offset = range.startOffset;
  } else {
    const pos = doc.caretPositionFromPoint?.(cx, y);
    if (pos) {
      node = pos.offsetNode;
      offset = pos.offset;
    }
  }
  if (node && field.contains(node)) {
    const r = document.createRange();
    r.setStart(node, offset);
    r.collapse(true);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
  } else setOffsets(field, edge === "first" ? 0 : readDom(field).text.length);
}
