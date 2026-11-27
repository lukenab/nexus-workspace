import { ALL_SUBJECTS, CHART_DAYS, LOG_KEEP_DAYS, MASTERED_DAYS, MIN_EASE, SECONDS_PER_ITEM, START_EASE } from "@/config/learn";
import type { Deck, DeckKind, Grade, LearnItem, ReviewLog } from "@/types/learn";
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

/** The item after being graded on `today`. */
export function gradeItem(item: LearnItem, grade: Grade, today: number): LearnItem {
  const ivl = nextInterval(item, grade);
  return { ...item, ivl, ease: nextEase(item.ease, grade), dueDay: today + ivl };
}

/** "Hôm nay", "3 ngày", "2 tháng": what the grade buttons show. */
export function intervalText(days: number): string {
  if (days < 1) return "Hôm nay";
  if (days < 30) return `${days} ngày`;
  return `${Math.round(days / 30)} tháng`;
}

export const dueIn = (deck: Deck, today: number) => deck.items.filter((i) => isDue(i, today)).length;
export const masteredIn = (deck: Deck) => deck.items.filter(isMastered).length;

/** Does an item of `subjectId` (null = none) belong to the filter `wanted` (a subject id, or ALL_SUBJECTS)? */
export const inSubject = (subjectId: string | null, wanted: string) => wanted === ALL_SUBJECTS || (subjectId ?? "") === wanted;

export type QueueEntry = { deckId: string; itemId: string };

/** The items to go through: the due ones, or every item of one deck when it is studied ahead of time. */
export function buildQueue(decks: Deck[], today: number, opts: { subject: string; deckId?: string; all?: boolean }): QueueEntry[] {
  const out: QueueEntry[] = [];
  for (const deck of decks) {
    if (opts.deckId ? deck.id !== opts.deckId : !inSubject(deck.subjectId, opts.subject)) continue;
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

/** The few sample items the preview "generates" (real generation would come from the document). */
export function sampleItems(deckId: string, title: string, kind: DeckKind, count: number, today: number): LearnItem[] {
  return Array.from({ length: count }, (_, i) => {
    const base = { id: crypto.randomUUID(), ease: START_EASE, ivl: 0, dueDay: today };
    const n = i + 1;
    if (kind === "cards") {
      return { ...base, q: `Ý chính ${n} của “${title}”?`, a: `Nội dung mẫu ${n}. Khi làm thật, đáp án sẽ lấy từ tài liệu bạn chọn.` };
    }
    const right = (i * 3 + 1) % 4;
    const wrongs = [1, 2, 3].map((k) => `Phương án sai ${k}`);
    const opts = [...wrongs.slice(0, right), `Đáp án đúng của câu ${n}`, ...wrongs.slice(right)];
    return { ...base, q: `Câu hỏi mẫu ${n} về “${title}”?`, a: `Đáp án đúng của câu ${n}`, opts, ans: right, ex: "Đây là nội dung mẫu của bản xem trước." };
  });
}

/** "Hôm nay", "Hôm qua", "3 ngày trước", "Tuần trước", "3 tuần trước". */
export function agoText(at: number, today: number): string {
  const days = Math.max(0, today - learnDay(new Date(at)));
  if (days === 0) return "Hôm nay";
  if (days === 1) return "Hôm qua";
  if (days < 7) return `${days} ngày trước`;
  const weeks = Math.floor(days / 7);
  return weeks <= 1 ? "Tuần trước" : `${weeks} tuần trước`;
}

/* ---------- multiple choice made from a deck of cards (the way Quizlet's Learn and Test do) ---------- */

export type Choice = { opts: string[]; ans: number };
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
export const canChoose = (deck: Deck): boolean => deck.kind === "cards" && new Set(deck.items.map((i) => norm(i.a))).size >= CHOICE_COUNT;

/**
 * For every card of a deck, a multiple-choice question: its own answer among three answers of other cards of the same deck (never one
 * that says the same thing), in a random order. Made once when the round starts, so a card keeps its options for the whole round.
 */
export function buildChoices(deck: Deck, rng: () => number = Math.random): Record<string, Choice> {
  const out: Record<string, Choice> = {};
  for (const item of deck.items) {
    const own = norm(item.a);
    const seen = new Set([own]);
    const pool: string[] = [];
    for (const other of deck.items) {
      const key = norm(other.a);
      if (other.id !== item.id && !seen.has(key)) {
        seen.add(key);
        pool.push(other.a);
      }
    }
    if (pool.length < CHOICE_COUNT - 1) continue;
    const opts = shuffled([item.a, ...shuffled(pool, rng).slice(0, CHOICE_COUNT - 1)], rng);
    out[item.id] = { opts, ans: opts.indexOf(item.a) };
  }
  return out;
}
