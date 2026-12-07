import { START_EASE } from "@/config/learn";
import { MULTI_COPY } from "@/config/quiz-multi";
import { checkItem, FULL_LIMITS, type DraftItem, type ItemKind } from "@/lib/deck-items";
import type { ItemResult, LearnItem } from "@/types/learn";

/** What the deck editor holds for one card or question while it is being written, and how it becomes an item. */
export type EditRow = {
  /** Stable for React while the row is on the screen. */
  key: string;
  /** The id of the item when the row came from a deck that exists; none for a row made here. */
  id?: string;
  q: string;
  a: string;
  /** A question's options (an empty list for a card) and the position of the right one. */
  opts: string[];
  ans: number;
  /** A question with several right answers: the positions of the options that are right (null: one right answer, `ans`). */
  multi: number[] | null;
  ex: string;
  /** A question's picture: the id of one the person sent (see lib/item-image.ts); none for no picture. */
  img?: string;
  /** The import said this question has a table or a figure and its picture is not added yet (only for the editor to remind). */
  needsImage?: boolean;
  /** Where the item is in the schedule (kept when it is edited). */
  ease?: number;
  ivl?: number;
  dueDay?: number;
  /** Where it stands in the current pass (kept when it is edited, see `LearnItem.res`). */
  res?: ItemResult;
};

export const QUIZ_OPTIONS = 4;
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

let counter = 0;
export const newKey = () => `r${++counter}`;

export const blankRow = (kind: ItemKind): EditRow => ({ key: newKey(), q: "", a: "", opts: kind === "quiz" ? Array.from({ length: QUIZ_OPTIONS }, () => "") : [], ans: 0, multi: null, ex: "" });

export const rowFromItem = (item: LearnItem): EditRow => ({ key: newKey(), id: item.id, q: item.q, a: item.a, opts: item.opts ? [...item.opts] : [], ans: item.ans ?? 0, multi: item.multi ? [...item.multi] : null, ex: item.ex ?? "", ...(item.img ? { img: item.img } : {}), ease: item.ease, ivl: item.ivl, dueDay: item.dueDay, ...(item.res !== undefined ? { res: item.res } : {}) });

/** A row made from an imported (or AI-made) item. */
export const rowFromDraft = (kind: ItemKind, d: DraftItem): EditRow => ({
  key: newKey(),
  q: d.q,
  a: d.a,
  opts: kind === "quiz" ? [...(d.opts ?? [])] : [],
  ans: d.ans ?? 0,
  multi: kind === "quiz" && d.multi ? [...d.multi] : null,
  ex: [d.ex, d.src ? `Nguồn: ${d.src}` : ""].filter(Boolean).join(" · "),
  ...(kind === "quiz" && d.needsImage ? { needsImage: true } : {}),
});

/** Nothing typed in it: such a row is left out when the deck is saved (the editor starts with a few). */
export const rowIsEmpty = (r: EditRow) => r.q.trim() === "" && r.a.trim() === "" && r.ex.trim() === "" && r.opts.every((o) => o.trim() === "");

export type Problem = { row: number; message: string };

/**
 * The items of the rows that have something in them, or what is wrong with the ones that cannot be kept ("Thẻ 3 thiếu định nghĩa").
 * An item keeps its id and its place in the schedule; a new one starts due today.
 */
export function buildItems(kind: ItemKind, rows: EditRow[], today: number, makeId: () => string = () => crypto.randomUUID()): { items: LearnItem[]; problems: Problem[] } {
  const items: LearnItem[] = [];
  const problems: Problem[] = [];
  const noun = kind === "quiz" ? "Câu" : "Thẻ";
  let n = 0;
  for (const r of rows) {
    n++;
    if (rowIsEmpty(r)) continue;
    const problem = (message: string) => problems.push({ row: n, message: `${noun} ${n} ${message}` });
    let raw: Record<string, unknown>;
    if (kind === "quiz") {
      if (r.q.trim() === "") {
        problem("thiếu câu hỏi.");
        continue;
      }
      const options: string[] = [];
      let ans = -1;
      const right: number[] = [];
      r.opts.forEach((o, i) => {
        if (o.trim() === "") return;
        if (i === r.ans) ans = options.length;
        if (r.multi?.includes(i)) right.push(options.length);
        options.push(o);
      });
      if (options.length < MIN_OPTIONS) {
        problem(`cần ít nhất ${MIN_OPTIONS} lựa chọn.`);
        continue;
      }
      if (r.multi) {
        if (right.length < 2) {
          problem(MULTI_COPY.needTwo);
          continue;
        }
        raw = { q: r.q, opts: options, ans: right[0], multi: right, ex: r.ex };
      } else {
        if (ans < 0) {
          problem("chưa có đáp án đúng: hãy chọn một lựa chọn đã điền.");
          continue;
        }
        raw = { q: r.q, opts: options, ans, ex: r.ex };
      }
    } else {
      if (r.q.trim() === "") {
        problem("thiếu thuật ngữ.");
        continue;
      }
      if (r.a.trim() === "") {
        problem("thiếu định nghĩa.");
        continue;
      }
      raw = { q: r.q, a: r.a, ex: r.ex };
    }
    const checked = checkItem(kind, raw, FULL_LIMITS, { multiline: true });
    if (!checked) {
      problem(kind === "quiz" ? "không hợp lệ: quá dài, hoặc có hai lựa chọn giống nhau." : "không hợp lệ: nội dung quá dài.");
      continue;
    }
    items.push({
      id: r.id ?? makeId(),
      q: checked.q,
      a: checked.a,
      ...(checked.opts ? { opts: checked.opts, ans: checked.ans, ...(checked.multi ? { multi: checked.multi } : {}) } : {}),
      ...(checked.ex ? { ex: checked.ex } : {}),
      ...(kind === "quiz" && r.img ? { img: r.img } : {}),
      ease: r.ease ?? START_EASE,
      ivl: r.ivl ?? 0,
      dueDay: r.dueDay ?? today,
      ...(r.res !== undefined ? { res: r.res } : {}),
    });
  }
  return { items, problems };
}
