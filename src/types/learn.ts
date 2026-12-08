/** How a deck is studied: flip a card, or pick an answer. */
export type DeckKind = "cards" | "quiz";

/** 0 Quên · 1 Khó · 2 Nhớ · 3 Dễ */
export type Grade = 0 | 1 | 2 | 3;

export type LearnItem = {
  id: string;
  q: string;
  /** The answer (a card's back; the right option of a quiz). */
  a: string;
  /** Quiz only: the options, which one is right, and why. */
  opts?: string[];
  ans?: number;
  /** A question with two or more right answers: all their positions in `opts`, in order (`ans` is the first). Absent for one right answer. */
  multi?: number[];
  ex?: string;
  /** Quiz only: the picture of the question (a table, a diagram): the id of one kept for the person on the server (see lib/item-image.ts). */
  img?: string;
  /** Spaced repetition: ease factor, current interval in days, and the day (see `learnDay`) it is due. */
  ease: number;
  ivl: number;
  dueDay: number;
  /**
   * How the item stands in the current pass through its deck, for the bar of the deck: 0 not done yet (a "Bắt đầu lại" puts every item here), 1 done and not forgotten
   * (any answer but "Quên"), 2 done and forgotten. Absent = never recorded: it is read from the schedule (`resultOf`). The schedule above is never touched by it.
   */
  res?: ItemResult;
};

export type ItemResult = 0 | 1 | 2;

export type Deck = {
  id: string;
  /** Name of the subject ("SWD392", "Tiếng Anh", …). */
  /** Id of the subject (types/subjects.ts); null = none. */
  subjectId: string | null;
  title: string;
  kind: DeckKind;
  items: LearnItem[];
  /** When it was last studied (ms), for "Tiếp tục học"; 0 = never. */
  lastAt: number;
  /** Put away (see lib/archive.ts): hidden from every page and from search until restored. ISO time. */
  archivedAt?: string | null;
  /** "Xóa vĩnh viễn": hidden at once, wiped for good after 24 hours so that "Hoàn tác" has time. ISO time. */
  deletedAt?: string | null;
  /** "Tạm dừng ôn": its items do not count as due while it is on (see `pausedOn`); the progress is kept. */
  paused?: boolean;
  /** The last day of the pause ('YYYY-MM-DD'); null or absent = until it is resumed. */
  pausedUntil?: string | null;
};

export type LearnDoc = {
  id: string;
  name: string;
  subjectId: string | null;
  /** "PDF" | "PPTX" | "DOCX" | "ẢNH" */
  ext: string;
  /** When it was added (ms). */
  addedAt: number;
  /** With a server: a file is stored for it and can be opened. */
  hasFile?: boolean;
  /** With a server: size of the stored file in bytes. */
  size?: number;
};

/** What was reviewed on one day for one subject. */
/** `fresh`: how many of the `n` were on an item never answered before (what the daily limit of new items counts); absent in what was kept before it was counted. */
export type Tally = { n: number; right: number; fresh?: number };
/** day number → subject id ("" = no subject) → tally. */
export type ReviewLog = Record<string, Record<string, Tally>>;

export type LearnTab = "review" | "decks" | "docs" | "progress";
