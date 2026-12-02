import { START_EASE } from "@/config/learn";
import type { Deck, DeckKind, LearnItem } from "@/types/learn";

/**
 * "Gộp đề": the questions (or cards) of several decks of one kind, taken together into the items of a new deck, with the repeats left out.
 * Pure: nothing is changed here, the dialog shows what comes out and the person decides.
 *
 * What counts as a repeat (the capitals, the accents and extra spaces do not matter; punctuation does):
 *  - a multiple choice question: the same question, the same set of options (in any order, since exams shuffle them) and the same right ones, and the
 *    same picture (or none);
 *  - a card: the same term and the same definition.
 * What only looks like one (a multiple choice question with the same words but other options or another right answer) is kept, and reported as
 * "nghi trùng" so the person can look at it, or dropped too when they ask. Two questions with different pictures are never taken for the same.
 * When the copy that is kept has no explanation and the repeat has one, the explanation is carried over. The items start fresh (due today), the schedules
 * of the decks they came from do not carry over.
 */
export const MERGE_MAX_ITEMS = 500;

const plain = (s: string): string => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d").replace(/\s+/g, " ").trim();
const SEP = "\u0001";

/** Everything that must agree for two multiple choice questions to be the same one. */
function quizKey(item: LearnItem): string {
  const opts = item.opts ?? [];
  const right = (item.multi && item.multi.length >= 2 ? item.multi : item.ans !== undefined ? [item.ans] : []).map((i) => plain(opts[i] ?? "")).sort();
  return [plain(item.q), opts.map(plain).sort().join(SEP), right.join(SEP), item.img ?? ""].join("\u0002");
}

export type DroppedItem = { q: string; /** The deck it was in. */ from: string; /** The deck of the copy that was kept. */ sameAs: string; /** "same": a repeat; "suspect": a question that only looked like one, dropped because the person asked. */ reason: "same" | "suspect" };
export type SuspectItem = { q: string; /** The decks of the two questions. */ titles: [string, string]; /** Left out of the new deck (the person asked), or kept with the other one. */ dropped: boolean };
export type MergeResult = { items: LearnItem[]; /** How many items the decks had together. */ total: number; dropped: DroppedItem[]; suspects: SuspectItem[] };

/** The decks can be merged only when there are at least two and all are of one kind. */
export function mergeKind(decks: Deck[]): DeckKind | null {
  return decks.length > 0 && decks.every((d) => d.kind === decks[0].kind) ? decks[0].kind : null;
}

/** The new deck's items, from the decks in the order they were picked. */
export function mergeDecks(decks: Deck[], today: number, opts: { dropSuspects?: boolean; makeId?: () => string } = {}): MergeResult {
  const makeId = opts.makeId ?? (() => crypto.randomUUID());
  const kept: { item: LearnItem; title: string; qKey: string }[] = [];
  const byExact = new Map<string, number>();
  const byQuestion = new Map<string, number[]>();
  const dropped: DroppedItem[] = [];
  const suspects: SuspectItem[] = [];
  let total = 0;

  for (const deck of decks) {
    const quiz = deck.kind === "quiz";
    for (const item of deck.items) {
      total++;
      const qKey = plain(item.q);
      const exact = quiz ? quizKey(item) : `${qKey}${SEP}${plain(item.a)}`;
      const same = byExact.get(exact);
      if (same !== undefined) {
        dropped.push({ q: item.q, from: deck.title, sameAs: kept[same].title, reason: "same" });
        if (!kept[same].item.ex && item.ex) kept[same].item.ex = item.ex;
        continue;
      }
      if (quiz) {
        // the same words as a question already kept, but not the same question; two different pictures mean two different questions
        const alike = (byQuestion.get(qKey) ?? []).filter((i) => !(kept[i].item.img && item.img && kept[i].item.img !== item.img));
        if (alike.length > 0) {
          const drop = !!opts.dropSuspects;
          suspects.push({ q: item.q, titles: [kept[alike[0]].title, deck.title], dropped: drop });
          if (drop) {
            dropped.push({ q: item.q, from: deck.title, sameAs: kept[alike[0]].title, reason: "suspect" });
            continue;
          }
        }
      }
      const copy: LearnItem = {
        id: makeId(),
        q: item.q,
        a: item.a,
        ...(item.opts ? { opts: [...item.opts], ...(item.ans !== undefined ? { ans: item.ans } : {}), ...(item.multi ? { multi: [...item.multi] } : {}) } : {}),
        ...(item.ex ? { ex: item.ex } : {}),
        ...(quiz && item.img ? { img: item.img } : {}),
        ease: START_EASE,
        ivl: 0,
        dueDay: today,
      };
      byExact.set(exact, kept.length);
      byQuestion.set(qKey, [...(byQuestion.get(qKey) ?? []), kept.length]);
      kept.push({ item: copy, title: deck.title, qKey });
    }
  }
  return { items: kept.map((k) => k.item), total, dropped, suspects };
}

/** "Tổng hợp: A + B + 2 đề khác" (at most 200 characters, the length of a deck's name). */
export function mergedTitle(decks: Deck[]): string {
  const names = decks.slice(0, 3).map((d) => d.title.trim()).filter(Boolean);
  const more = decks.length - 3;
  return `Tổng hợp: ${names.join(" + ")}${more > 0 ? ` + ${more} đề khác` : ""}`.slice(0, 200);
}

/** The subject the new deck starts with: the one all the decks share, otherwise none. */
export function mergedSubject(decks: Deck[]): string | null {
  return decks.length > 0 && decks.every((d) => d.subjectId === decks[0].subjectId) ? decks[0].subjectId : null;
}
