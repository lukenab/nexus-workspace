import { checkItem, FULL_LIMITS, type DraftItem, type ItemKind } from "@/lib/deck-items";

/**
 * Importing cards from text the way Quizlet does: paste, say what separates a term from its definition and one card from the next,
 * and see the cards before anything is kept. On top of that Nexus recognises, by itself, three other shapes: JSON (what the AI
 * makes, so a deck can be written by any chatbot), a CSV or TSV with a header row (question, answer, or question, A, B, C, D,
 * correct), and multiple-choice text (a question, lines "A. …", the right one marked with * or by an "Đáp án: B" line).
 * Everything goes through `checkItem`, so what comes out is clean whatever came in.
 */

export const MAX_IMPORT_ITEMS = 500;

export type ImportFormat = "json" | "mc" | "delimited";
export type ImportOptions = { between?: string; rows?: string };
export type ImportResult = {
  format: ImportFormat;
  kind: ItemKind;
  items: DraftItem[];
  /** Records that were there but could not be used (no definition, a quiz with no right answer, too long). */
  skipped: number;
  /** More than MAX_IMPORT_ITEMS were given; the rest were left out. */
  truncated: boolean;
  /** The separators that were used (for the delimited format; the detected ones when none were given). */
  between: string;
  rows: string;
  /** JSON that does not parse, or nothing that looks like a deck. */
  error?: string;
  /** What is wrong with a JSON record, in Vietnamese and naming the record ("Mục 3: …"); the import waits until there are none. */
  problems: string[];
};

/* ---------- what shape is it ---------- */

/** A JSON value that looks like a deck: an object holding a list, or a list of objects. */
function looksLikeDeck(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  if (Array.isArray(v)) return v.length > 0 && v.every((e) => e && typeof e === "object" && !Array.isArray(e));
  return ["items", "cards", "questions"].some((k) => Array.isArray((v as Record<string, unknown>)[k]));
}

/** Where the bracket opened at `start` is closed (strings and their escapes are skipped); -1 when it never is. */
function closingIndex(text: string, start: number): number {
  let depth = 0;
  let inString = false;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (c === "\\") i++;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === "{" || c === "[") depth++;
    else if ((c === "}" || c === "]") && --depth === 0) return i;
  }
  return -1;
}

/**
 * The JSON of a deck inside text that may also hold a ``` fence or a few words of a chatbot before and after it: the outermost object
 * (or list of objects) that reads as JSON. The whole text when it is JSON by itself; null when there is none.
 */
export function extractJson(text: string): string | null {
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) {
    try {
      JSON.parse(t);
      return t;
    } catch {
      /* a fence or words around it, or broken JSON: look inside below */
    }
  }
  let tries = 0;
  for (let i = 0; i < t.length && tries < 20; i++) {
    if (t[i] !== "{" && t[i] !== "[") continue;
    tries++;
    const end = closingIndex(t, i);
    if (end < 0) continue;
    const candidate = t.slice(i, end + 1);
    try {
      if (looksLikeDeck(JSON.parse(candidate))) return candidate;
    } catch {
      /* not JSON: try the next bracket */
    }
    i = end;
  }
  return null;
}

/** Text that starts like JSON (an opening bracket, then a quote or another bracket) though it does not read as JSON: cut off by the chatbot, or a comma too many. */
const startsLikeJson = (text: string) => /^[[{]\s*["{[\]}]/.test(text.trim().replace(/^```[a-z]*\s*/i, ""));

export function detectFormat(text: string): ImportFormat {
  if (extractJson(text) !== null || startsLikeJson(text)) return "json";
  if (/^\s*[Aa][.)]\s+\S/m.test(text) && /^\s*[Bb][.)]\s+\S/m.test(text)) return "mc";
  return "delimited";
}

/** The separators to start from: a tab between a term and its definition when there is one, else "::", else a comma; a new line between cards. */
export function detectSeparators(text: string): { between: string; rows: string } {
  const between = text.includes("\t") ? "\t" : text.includes("::") ? "::" : (text.match(/,/g)?.length ?? 0) >= Math.max(1, text.split("\n").filter((l) => l.trim()).length / 2) ? "," : "\t";
  const rows = !text.includes("\n") && text.includes(";") ? ";" : "\n";
  return { between, rows };
}

/* ---------- delimited text ---------- */

/** Splits into records and fields. A field in double quotes may hold the separators and line breaks ("" is a quote inside), as Excel and Google Sheets write them. */
export function splitRecords(text: string, between: string, rows: string): string[][] {
  const out: string[][] = [];
  let rec: string[] = [];
  let field = "";
  let quoted = false;
  let i = 0;
  const endRecord = () => {
    rec.push(field);
    out.push(rec);
    rec = [];
    field = "";
  };
  while (i < text.length) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else {
          quoted = false;
          i++;
        }
      } else {
        field += c;
        i++;
      }
      continue;
    }
    if (c === '"' && field === "") {
      quoted = true;
      i++;
    } else if (between && text.startsWith(between, i)) {
      rec.push(field);
      field = "";
      i += between.length;
    } else if (rows === "\n" ? c === "\n" || text.startsWith("\r\n", i) : rows !== "" && text.startsWith(rows, i)) {
      endRecord();
      i += rows === "\n" && c === "\r" ? 2 : rows.length;
    } else {
      field += c;
      i++;
    }
  }
  if (field !== "" || rec.length > 0) endRecord();
  return out;
}

const QUESTION_HEADS = ["question", "q", "term", "front", "câu hỏi", "cau hoi", "thuật ngữ", "thuat ngu", "mặt trước", "mat truoc"];
const ANSWER_HEADS = ["answer", "a", "definition", "back", "đáp án", "dap an", "định nghĩa", "dinh nghia", "mặt sau", "mat sau"];
const CORRECT_HEADS = ["correct", "correct answer", "right", "đáp án đúng", "dap an dung", "answer", "đáp án", "dap an"];
const EXPLAIN_HEADS = ["explanation", "ex", "explain", "note", "giải thích", "giai thich", "ghi chú", "ghi chu"];
const OPTION_HEAD = /^(?:(?:option|opt|choice|lựa chọn|lua chon|phương án|phuong an)\s*)?([a-f1-6])$/;

const idx = (heads: string[], names: string[]) => heads.findIndex((h) => names.includes(h));

/** "B" → 1, "2" → 1, or the option that has this very text; -1 when it is none of them. */
export function answerIndex(designator: string, options: string[]): number {
  const d = designator.trim();
  if (/^[A-Fa-f]$/.test(d)) return d.toUpperCase().charCodeAt(0) - 65;
  if (/^[1-6]$/.test(d)) return Number(d) - 1;
  return options.findIndex((o) => o.trim().toLowerCase() === d.toLowerCase());
}

function fromRecords(records: string[][], between: string): { kind: ItemKind; items: DraftItem[]; skipped: number } {
  const rows = records.filter((r) => r.some((f) => f.trim() !== ""));
  const heads = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const optionCols = heads.map((h, i) => ({ i, m: OPTION_HEAD.exec(h) })).filter((x) => x.m);
  const qCol = idx(heads, QUESTION_HEADS);

  // A header row with option columns is a quiz.
  if (qCol >= 0 && optionCols.length >= 2) {
    const correctCol = idx(heads, CORRECT_HEADS.filter((h) => h !== "a"));
    const exCol = idx(heads, EXPLAIN_HEADS);
    const items: DraftItem[] = [];
    let skipped = 0;
    for (const r of rows.slice(1)) {
      const options = optionCols.map((c) => (r[c.i] ?? "").trim()).filter((o) => o !== "");
      const ans = correctCol >= 0 ? answerIndex(r[correctCol] ?? "", options) : -1;
      const item = checkItem("quiz", { q: r[qCol], opts: options, ans, ex: exCol >= 0 ? r[exCol] : undefined }, FULL_LIMITS, { multiline: true });
      if (item) items.push(item);
      else skipped++;
    }
    return { kind: "quiz", items, skipped };
  }

  // A header row with a question column and an answer column is a deck of cards.
  const aCol = idx(heads, ANSWER_HEADS);
  if (qCol >= 0 && aCol >= 0 && qCol !== aCol) {
    const exCol = idx(heads, EXPLAIN_HEADS);
    const items: DraftItem[] = [];
    let skipped = 0;
    for (const r of rows.slice(1)) {
      const item = checkItem("cards", { q: r[qCol], a: r[aCol], ex: exCol >= 0 ? r[exCol] : undefined }, FULL_LIMITS, { multiline: true });
      if (item) items.push(item);
      else skipped++;
    }
    return { kind: "cards", items, skipped };
  }

  // No header: the first field is the term, the rest is the definition.
  const items: DraftItem[] = [];
  let skipped = 0;
  for (const r of rows) {
    const item = r.length >= 2 ? checkItem("cards", { q: r[0], a: r.slice(1).join(between) }, FULL_LIMITS, { multiline: true }) : null;
    if (item) items.push(item);
    else skipped++;
  }
  return { kind: "cards", items, skipped };
}

/* ---------- multiple-choice text ---------- */

const OPTION_LINE = /^\s*(\*?)\s*([A-Fa-f])[.)]\s*(.*\S.*)$/;
/** "Đáp án: B" or, for a question with several right answers, "Đáp án: B, D" (also "và", "and", "&", "/"). */
const ANSWER_LINE = /^\s*(?:đáp án|dap an|answer|correct)\s*[:：]\s*([A-Fa-f](?:\s*(?:[,;&/]|và|and)\s*[A-Fa-f])*)\s*(?:[.)]|$)/i;
const EXPLAIN_LINE = /^\s*(?:giải thích|giai thich|explanation|explain)\s*[:：]\s*(.+)$/i;
const NUMBERING = /^\s*(?:câu|cau|question)?\s*\d+\s*[.):]\s*/i;

export function fromMcText(text: string): { items: DraftItem[]; skipped: number } {
  const items: DraftItem[] = [];
  let skipped = 0;
  let cur: { q: string[]; opts: string[]; ans: number; marks: number[]; letters: number[]; ex: string } | null = null;
  const finish = () => {
    if (cur && (cur.q.length || cur.opts.length)) {
      // an "Đáp án:" line wins over the marks; two or more right ones make a question with several right answers
      const right = [...new Set(cur.letters.length ? cur.letters : cur.marks)].sort((a, b) => a - b);
      const item = checkItem("quiz", { q: cur.q.join(" "), opts: cur.opts, ans: right.length ? right[0] : cur.ans, ...(right.length >= 2 ? { multi: right } : {}), ex: cur.ex || undefined }, FULL_LIMITS, { multiline: true });
      if (item) items.push(item);
      else skipped++;
    }
    cur = null;
  };
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    if (line.trim() === "") {
      finish();
      continue;
    }
    cur ??= { q: [], opts: [], ans: -1, marks: [], letters: [], ex: "" };
    const opt = OPTION_LINE.exec(line);
    const answer = ANSWER_LINE.exec(line);
    const explain = EXPLAIN_LINE.exec(line);
    if (answer) {
      cur.letters = (answer[1].match(/[A-Fa-f]/g) ?? []).map((l) => l.toUpperCase().charCodeAt(0) - 65);
      cur.ans = cur.letters[0] ?? -1;
    }
    else if (explain) cur.ex = explain[1];
    else if (opt) {
      let body = opt[3].trim();
      // the right one is marked with * before the letter, at the end or the start of the text, or with (đúng) / ✓
      const marked = opt[1] === "*" || /\s*\*\s*$/.test(body) || /^\*\s*/.test(body) || /\s*(?:\(đúng\)|\(correct\)|✓|✔)\s*$/i.test(body);
      body = body.replace(/\s*\*\s*$/, "").replace(/^\*\s*/, "").replace(/\s*(?:\(đúng\)|\(correct\)|✓|✔)\s*$/i, "").trim();
      if (marked) {
        cur.ans = cur.opts.length;
        cur.marks.push(cur.opts.length);
      }
      cur.opts.push(body);
    } else {
      // a new question starts when options were already collected for the one before
      if (cur.opts.length) {
        finish();
        cur = { q: [], opts: [], ans: -1, marks: [], letters: [], ex: "" };
      }
      cur.q.push(line.replace(NUMBERING, "").trim());
    }
  }
  finish();
  return { items, skipped };
}

/* ---------- JSON ---------- */

const pick = (o: Record<string, unknown>, names: string[]) => names.map((n) => o[n]).find((v) => v !== undefined && v !== null);

const asText = (v: unknown) => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

/** The reason a quiz record cannot be used, in Vietnamese ("" when it is fine); `options` and `given` are what the record holds. */
/** "ans" as a chatbot may write it: a digit in a string ("2") is a position counted from 0 like the number, a letter ("C") is that option; in a list the same way. */
const plainOne = (v: unknown): unknown => (typeof v === "string" && /^\s*\d+\s*$/.test(v) ? Number(v) : typeof v === "string" && /^\s*[A-Fa-f]\s*$/.test(v) ? v.trim().toUpperCase().charCodeAt(0) - 65 : v);
const plainAns = (v: unknown): unknown => (Array.isArray(v) ? v.map(plainOne) : plainOne(v));

function quizProblem(options: string[] | null, given: unknown, multi: boolean): string {
  if (options === null || options.length < 2) return `"opts" có ít hơn 2 lựa chọn (hiện có ${options?.length ?? 0}).`;
  if (options.length > FULL_LIMITS.maxOpts) return `"opts" có ${options.length} lựa chọn, tối đa ${FULL_LIMITS.maxOpts}.`;
  if (options.some((o) => o.trim() === "")) return `"opts" có lựa chọn bị bỏ trống.`;
  if (given === undefined) return `thiếu "ans" (vị trí đáp án đúng, đếm từ 0).`;
  const last = options.length - 1;
  const range = `có ${options.length} lựa chọn nên "ans" chỉ từ 0 đến ${last}`;
  if (Array.isArray(given)) {
    if (!multi) return `"ans" là một mảng nhưng thiếu "multi": true. Câu một đáp án dùng "ans" là một số, ví dụ 1.`;
    if (given.length === 0) return `"ans" là mảng rỗng: cần ít nhất một vị trí đáp án đúng.`;
    const bad = given.filter((g) => !isInt(g) || g < 0 || g > last);
    if (bad.length > 0) return `"ans" có vị trí ngoài phạm vi (${bad.map(String).join(", ")}): ${range}.`;
    const twice = given.filter((g, i) => given.indexOf(g) !== i);
    if (twice.length > 0) return `"ans" có vị trí trùng nhau (${[...new Set(twice)].join(", ")}).`;
    return "";
  }
  if (multi) return `"multi" là true thì "ans" phải là một mảng, ví dụ [0, 2].`;
  if (typeof given === "string") return answerIndex(given, options) >= 0 ? "" : `"ans" là “${given}” nhưng không khớp lựa chọn nào: hãy dùng số vị trí, đếm từ 0.`;
  if (!isInt(given)) return `"ans" phải là số nguyên đếm từ 0.`;
  if (given < 0 || given > last) return `"ans" là ${given}, ngoài phạm vi: ${range}.`;
  return "";
}

export function fromJson(text: string): { kind: ItemKind; items: DraftItem[]; skipped: number; problems: string[]; title?: string; error?: string } {
  const none = { kind: "cards" as ItemKind, items: [] as DraftItem[], skipped: 0, problems: [] as string[] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ...none, error: "Không đọc được JSON. Thường là chatbot dừng giữa chừng hoặc thừa dấu phẩy: hãy bảo nó gửi lại đầy đủ." };
  }
  const root = data && typeof data === "object" && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  const list = Array.isArray(data) ? data : root && Array.isArray(root.items) ? root.items : root && Array.isArray(root.cards) ? root.cards : root && Array.isArray(root.questions) ? root.questions : null;
  if (!list) return { ...none, error: "Không thấy danh sách thẻ trong JSON. Cần một mảng, hoặc một đối tượng có “items”." };

  const records = list.map((e) => (e && typeof e === "object" && !Array.isArray(e) ? (e as Record<string, unknown>) : null));
  const wantsQuiz = (root?.kind === "quiz") || (root?.kind !== "cards" && records.some((r) => r && Array.isArray(pick(r, ["opts", "options", "choices"]))));
  const kind: ItemKind = wantsQuiz ? "quiz" : "cards";
  const items: DraftItem[] = [];
  const problems: string[] = [];
  records.forEach((r, n) => {
    const fail = (why: string) => problems.push(`Mục ${n + 1}: ${why}`);
    if (!r) return fail("không phải một đối tượng JSON.");
    const q = pick(r, ["q", "question", "term", "front"]);
    const ex = pick(r, ["ex", "explanation", "note"]);
    const src = pick(r, ["src", "source"]);
    if (asText(q).trim() === "") return fail(`thiếu "q" (${kind === "quiz" ? "câu hỏi" : "thuật ngữ"}).`);
    let raw: Record<string, unknown>;
    if (kind === "quiz") {
      const rawOptions = pick(r, ["opts", "options", "choices"]);
      const options = Array.isArray(rawOptions) ? rawOptions.map((o) => asText(o)) : null;
      const given = plainAns(pick(r, ["ans", "correctIndex", "correct", "answer"]));
      const why = quizProblem(options, given, r.multi === true);
      if (why) return fail(why);
      // "multi": true with a list of positions is a question with several right answers
      const right = Array.isArray(given) ? [...(given as number[])].sort((a, b) => a - b) : null;
      const ans = right ? right[0] : typeof given === "string" ? answerIndex(given, options!) : (given as number);
      raw = { q, opts: options, ans, ...(right ? { multi: right } : {}), ex, src, ...(r.img === true ? { needsImage: true } : {}) };
    } else {
      const a = pick(r, ["a", "answer", "definition", "back"]);
      if (asText(a).trim() === "") return fail(`thiếu "a" (định nghĩa).`);
      raw = { q, a, ex, src };
    }
    const item = checkItem(kind, raw, FULL_LIMITS, { multiline: true });
    if (item) items.push(item);
    else if (kind === "quiz" && new Set((raw.opts as string[]).map((o) => o.trim().toLowerCase())).size !== (raw.opts as string[]).length) fail("có hai lựa chọn giống nhau trong “opts”.");
    else fail("nội dung quá dài hoặc không hợp lệ.");
  });
  return { kind, items, skipped: problems.length, problems, ...(typeof root?.title === "string" ? { title: root.title } : {}) };
}

/* ---------- the same card twice ---------- */

/** What makes two cards the same: the same term and the same definition (the right answer, for a quiz), whatever the capitals and spaces. */
const sameCardKey = (it: DraftItem) => [it.q, it.a].map((s) => s.replace(/\s+/g, " ").trim().toLowerCase()).join("\u0000");

/**
 * The cards without the ones that came before, and how many were left out. The first of the same cards stays, the order is kept.
 * A term that comes twice with two different definitions is not a repeat: both are kept.
 */
export function withoutRepeats(items: DraftItem[]): { items: DraftItem[]; repeated: number } {
  const seen = new Set<string>();
  const kept = items.filter((it) => {
    const key = sameCardKey(it);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { items: kept, repeated: items.length - kept.length };
}

/* ---------- the whole thing ---------- */

/** Reads pasted or loaded text. With no separators given, the ones that fit the text are used (and returned, so the screen can show them). */
export function parseImport(text: string, options: ImportOptions = {}): ImportResult & { title?: string } {
  const format = detectFormat(text);
  const detected = detectSeparators(text);
  const between = options.between ?? detected.between;
  const rows = options.rows ?? detected.rows;
  const base = { format, between, rows };
  const finish = (kind: ItemKind, items: DraftItem[], skipped: number, extra: { title?: string; error?: string; problems?: string[] } = {}) => ({
    ...base,
    problems: [] as string[],
    kind,
    items: items.slice(0, MAX_IMPORT_ITEMS),
    skipped,
    truncated: items.length > MAX_IMPORT_ITEMS,
    ...extra,
  });
  if (text.trim() === "") return finish("cards", [], 0);
  if (format === "json") {
    const r = fromJson(extractJson(text) ?? text.trim());
    return finish(r.kind, r.items, r.skipped, { problems: r.problems, ...(r.title ? { title: r.title } : {}), ...(r.error ? { error: r.error } : {}) });
  }
  if (format === "mc") {
    const r = fromMcText(text);
    return finish("quiz", r.items, r.skipped);
  }
  const r = fromRecords(splitRecords(text, between, rows), between);
  return finish(r.kind, r.items, r.skipped);
}
