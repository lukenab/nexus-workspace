import { ALL_SUBJECTS, CHART_DAYS, LOG_KEEP_DAYS, MASTERED_DAYS, MIN_EASE, SECONDS_PER_ITEM, START_EASE } from "@/config/learn";
import type { Deck, Grade, ItemResult, LearnItem, ReviewLog } from "@/types/learn";
import type { Subject } from "@/types/subjects";

const DAY_MS = 86_400_000;

/** A calendar day as a whole number (days since 1970-01-01 of the visitor's own date), so days can be added and compared. */
export function learnDay(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS);
}

const dayKey = (day: number) => String(day);

/** Weekday label of a day number: "CN", "T2" … "T7". */
export function weekdayLabel(day: number): string {
  const wd = new Date(day * DAY_MS).getUTCDay();
  return wd === 0 ? "CN" : `T${wd + 1}`;
}

export const isDue = (item: LearnItem, today: number) => item.dueDay <= today;

/** A date 'YYYY-MM-DD' as a day number (see `learnDay`). */
const dateDay = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY_MS);

/** Is the deck paused ("Tạm dừng ôn") on `today`: switched on, and its last day (when it has one) has not gone by. Nothing is lost by it: the schedule of its items stays as it is. */
export function pausedOn(deck: Deck, today: number): boolean {
  if (!deck.paused) return false;
  return !deck.pausedUntil || today <= dateDay(deck.pausedUntil);
}
export const isMastered = (item: LearnItem) => item.ivl >= MASTERED_DAYS;

/** The interval (days) an item would get for a grade. 0 = again today. */
export function nextInterval(item: LearnItem, grade: Grade): number {
  const { ivl, ease } = item;
  if (grade === 0) return 0;
  if (grade === 1) return Math.max(1, Math.round(ivl * 1.2));
  if (grade === 2) return ivl < 1 ? 2 : Math.round(ivl * ease);
  return ivl < 1 ? 4 : Math.round(ivl * ease * 1.3);
}

export function nextEase(ease: number, grade: Grade): number {
  if (grade === 0) return Math.max(MIN_EASE, ease - 0.2);
  if (grade === 1) return Math.max(MIN_EASE, ease - 0.15);
  if (grade === 3) return ease + 0.15;
  return ease;
}

/** The item after being graded on `today`: its schedule moves, and the pass records it as done: right (any answer but "Quên") or wrong. */
export function gradeItem(item: LearnItem, grade: Grade, today: number): LearnItem {
  const ivl = nextInterval(item, grade);
  return { ...item, ivl, ease: nextEase(item.ease, grade), dueDay: today + ivl, res: grade === 0 ? 2 : 1 };
}

/** A new pass through a deck ("Bắt đầu lại"): every item is "not done yet" for the bar. The schedule of the items is not touched. */
export const restartPass = (items: LearnItem[]): LearnItem[] => items.map((i) => (i.res === 0 ? i : { ...i, res: 0 }));

/** "Hôm nay", "3 ngày", "2 tháng": what the grade buttons show. */
export function intervalText(days: number): string {
  if (days < 1) return "Hôm nay";
  if (days < 30) return `${days} ngày`;
  return `${Math.round(days / 30)} tháng`;
}

/** How many items of a deck are due today; a paused deck has none. */
export const dueIn = (deck: Deck, today: number) => (pausedOn(deck, today) ? 0 : deck.items.filter((i) => isDue(i, today)).length);
/** Never answered yet: still where a new item starts (any answer moves the ease or the interval). */
export const isNew = (item: LearnItem) => item.ivl === 0 && item.ease === START_EASE;
/** Items due that were seen before: what "Ôn" is about. A deck that only has new items is learnt ("Học"), not reviewed. */
export const reviewDueIn = (deck: Deck, today: number) => (pausedOn(deck, today) ? 0 : deck.items.filter((i) => isDue(i, today) && !isNew(i)).length);
export const masteredIn = (deck: Deck) => deck.items.filter(isMastered).length;
/**
 * Where an item stands in the pass the bar shows: what was recorded (`res`), and for an item that has none (made before it was kept) what its schedule says: never answered is 0,
 * the last answer was "Quên" (interval back at 0) is 2, anything else 1.
 */
export function resultOf(item: LearnItem): ItemResult {
  if (item.res !== undefined) return item.res;
  if (isNew(item)) return 0;
  return item.ivl >= 1 ? 1 : 2;
}

/** How the answers on a deck stand in the current pass: `right`, `wrong` and `fresh` (not done yet). They add up to the deck's size. */
export function resultCounts(deck: Deck): { right: number; wrong: number; fresh: number } {
  let right = 0;
  let wrong = 0;
  let fresh = 0;
  for (const item of deck.items) {
    const r = resultOf(item);
    if (r === 1) right++;
    else if (r === 2) wrong++;
    else fresh++;
  }
  return { right, wrong, fresh };
}

/** Does an item of `subjectId` (null = none) belong to the filter `wanted` (a subject id, or ALL_SUBJECTS)? */
export const inSubject = (subjectId: string | null, wanted: string) => wanted === ALL_SUBJECTS || (subjectId ?? "") === wanted;

export type QueueEntry = { deckId: string; itemId: string };

/** The items to go through: the due ones of the decks that are not paused, or every item of one deck when it is studied ahead of time (a paused deck can still be studied by name). */
export function buildQueue(decks: Deck[], today: number, opts: { subject: string; deckId?: string; all?: boolean }): QueueEntry[] {
  const out: QueueEntry[] = [];
  for (const deck of decks) {
    if (opts.deckId ? deck.id !== opts.deckId : !inSubject(deck.subjectId, opts.subject) || pausedOn(deck, today)) continue;
    for (const item of deck.items) {
      if (opts.all || isDue(item, today)) out.push({ deckId: deck.id, itemId: item.id });
    }
  }
  return out;
}

export const estimateMinutes = (items: number) => Math.max(1, Math.ceil((items * SECONDS_PER_ITEM) / 60));

/** "22 phút", "1 giờ 5 phút". */
export function studyTimeText(items: number): string {
  const minutes = Math.round((items * SECONDS_PER_ITEM) / 60);
  if (minutes < 60) return `${minutes} phút`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} giờ ${rest} phút` : `${Math.floor(minutes / 60)} giờ`;
}

/** Adds one answered item to the log (and drops days older than the history kept). `subjectId` null = no subject. */
export function addReview(log: ReviewLog, day: number, subjectId: string | null, right: boolean): ReviewLog {
  const next: ReviewLog = {};
  for (const [key, subjects] of Object.entries(log)) {
    if (Number(key) > day - LOG_KEEP_DAYS) next[key] = subjects;
  }
  const today = { ...next[dayKey(day)] };
  const subject = subjectId ?? "";
  const t = today[subject] ?? { n: 0, right: 0 };
  today[subject] = { n: t.n + 1, right: t.right + (right ? 1 : 0) };
  next[dayKey(day)] = today;
  return next;
}

export type DayBar = { day: number; label: string; n: number; today: boolean };

/** The last 7 days (oldest first, today last) with the number of items reviewed. */
export function weekSeries(log: ReviewLog, today: number, subject: string): DayBar[] {
  const bars: DayBar[] = [];
  for (let day = today - CHART_DAYS + 1; day <= today; day++) {
    const n = Object.entries(log[dayKey(day)] ?? {}).reduce((sum, [s, t]) => sum + (inSubject(s, subject) ? t.n : 0), 0);
    bars.push({ day, label: weekdayLabel(day), n, today: day === today });
  }
  return bars;
}

/** Items reviewed and remembered right over the last 7 days. */
export function weekTotals(log: ReviewLog, today: number, subject: string): { n: number; right: number } {
  let n = 0;
  let right = 0;
  for (let day = today - CHART_DAYS + 1; day <= today; day++) {
    for (const [s, t] of Object.entries(log[dayKey(day)] ?? {})) {
      if (!inSubject(s, subject)) continue;
      n += t.n;
      right += t.right;
    }
  }
  return { n, right };
}

export type SubjectMastery = { subject: Subject; done: number; total: number };

/**
 * Learnt items per subject, for the subjects given (the ones not archived) that have items; one subject when the filter is set.
 * Decks with no subject, or whose subject is archived, are left out.
 */
export function masteryBySubject(decks: Deck[], subjects: Subject[], filter: string): SubjectMastery[] {
  const rows: SubjectMastery[] = [];
  for (const subject of subjects) {
    if (!inSubject(subject.id, filter)) continue;
    const own = decks.filter((d) => d.subjectId === subject.id);
    const total = own.reduce((n, d) => n + d.items.length, 0);
    if (total > 0) rows.push({ subject, done: own.reduce((n, d) => n + masteredIn(d), 0), total });
  }
  return rows;
}

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

/** Search that ignores case and Vietnamese accents ("de cuong" finds "Đề cương"). */
export const matchesQuery = (text: string, query: string) => strip(text).includes(strip(query.trim()));

/** The kind of a document, for the color of its badge ("ẢNH" is any image). */
export type DocKind = "pdf" | "docx" | "pptx" | "img" | "other";
export const docKind = (ext: string): DocKind => ({ PDF: "pdf", DOCX: "docx", PPTX: "pptx", ẢNH: "img" } as Record<string, DocKind>)[ext.toUpperCase()] ?? "other";

/** Name of a file without its extension. */
export const baseName = (name: string) => name.replace(/\.[^./\\]+$/, "");

/** "Hôm nay", "Hôm qua", "3 ngày trước", "Tuần trước", "3 tuần trước". */
export function agoText(at: number, today: number): string {
  const days = Math.max(0, today - learnDay(new Date(at)));
  if (days === 0) return "Hôm nay";
  if (days === 1) return "Hôm qua";
  if (days < 7) return `${days} ngày trước`;
  const weeks = Math.floor(days / 7);
  return weeks <= 1 ? "Tuần trước" : `${weeks} tuần trước`;
}

/** The line of a deck about when it was studied: "Ôn lần cuối: hôm qua", "Ôn lần cuối: 14:30" (today shows just the time), or "Chưa học" when it never was (`lastAt` 0). */
export function lastStudiedText(lastAt: number, today: number): string {
  if (!(lastAt > 0)) return "Chưa học";
  const when = agoText(lastAt, today).toLowerCase();
  if (when !== "hôm nay") return `Ôn lần cuối: ${when}`;
  const d = new Date(lastAt);
  const p = (n: number) => String(n).padStart(2, "0");
  return `Ôn lần cuối: ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* ---------- multiple choice made from a deck of cards (the way Quizlet's Learn and Test do) ---------- */

/** `q` is the question when it is not the card's own (a round asked the other way round: the definition is the question, the terms are the options). */
export type Choice = { opts: string[]; ans: number; q?: string };
/** How many options a question made from a card has: the right answer and three taken from other cards. */
export const CHOICE_COUNT = 4;

const norm = (s: string) => s.trim().toLowerCase();

function shuffled<T>(list: T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A deck of cards with at least four different answers can be asked as multiple choice. */
export const canChoose = (deck: Deck, reverse = false): boolean => deck.kind === "cards" && new Set(deck.items.map((i) => norm(reverse ? i.q : i.a))).size >= CHOICE_COUNT;

/** A card that was answered wrongly or hard before: its ease is lower than where a card starts. */
export const isHard = (item: LearnItem): boolean => item.ease < START_EASE;

/**
 * For every card of a deck, a multiple-choice question: its own answer among three answers of other cards of the same deck (never one
 * that says the same thing), in a random order. Made once when the round starts, so a card keeps its options for the whole round.
 */
export function buildChoices(deck: Deck, rng: () => number = Math.random, reverse = false): Record<string, Choice> {
  const out: Record<string, Choice> = {};
  const side = (i: LearnItem) => (reverse ? i.q : i.a);
  for (const item of deck.items) {
    const own = norm(side(item));
    const seen = new Set([own]);
    const pool: string[] = [];
    for (const other of deck.items) {
      const key = norm(side(other));
      if (other.id !== item.id && !seen.has(key)) {
        seen.add(key);
        pool.push(side(other));
      }
    }
    if (pool.length < CHOICE_COUNT - 1) continue;
    const opts = shuffled([side(item), ...shuffled(pool, rng).slice(0, CHOICE_COUNT - 1)], rng);
    out[item.id] = reverse ? { opts, ans: opts.indexOf(side(item)), q: item.a } : { opts, ans: opts.indexOf(side(item)) };
  }
  return out;
}

/** The ways a deck can be studied, for the line under its name: a deck of cards can be a flashcard round and, with enough different answers, multiple choice; a quiz is multiple choice only. */
export function studyModes(deck: Deck): ("flashcard" | "quiz")[] {
  if (deck.kind === "quiz") return ["quiz"];
  return canChoose(deck) ? ["flashcard", "quiz"] : ["flashcard"];
}
