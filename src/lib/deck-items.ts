import { z } from "zod";

/**
 * What a card or a question must look like, whoever made it: an import or the person typing. One place, so the two agree.
 * `checkItem` takes what was given (any shape) and returns the clean item, or null when it cannot be used.
 */

/** `multi` is a question with two or more right answers: all of their positions in `opts`, in order (`ans` is the first of them, and `a` their texts joined). */
export type DraftItem = { q: string; a: string; ex?: string; src?: string; opts?: string[]; ans?: number; multi?: number[]; /** A question the import says has a table or a figure: its picture is still to be added. */ needsImage?: boolean };
export type ItemKind = "cards" | "quiz";

export type Limits = { q: number; a: number; opt: number; ex: number; src: number; minOpts: number; maxOpts: number };
/** What a deck may hold when a person writes or imports it (the server's own limits are a little wider). */
export const FULL_LIMITS: Limits = { q: 2000, a: 4000, opt: 500, ex: 4000, src: 60, minOpts: 2, maxOpts: 6 };

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Drops control characters and trims; with `multiline` the line breaks stay (a definition may have several lines), otherwise everything becomes one line. */
export function cleanText(s: string, multiline = false): string {
  const t = s.replace(CONTROL, "").replace(/\r\n?/g, "\n");
  return (multiline ? t.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n") : t.replace(/\s+/g, " ")).trim();
}

const text = (max: number, multiline: boolean) => z.string().transform((s) => cleanText(s, multiline)).pipe(z.string().min(1).max(max));
const optionalText = (max: number, multiline: boolean) => z.string().transform((s) => cleanText(s, multiline)).pipe(z.string().max(max)).optional().catch(undefined);

/** One item of a deck of `kind`, checked against `limits`; null when it does not fit (empty, too long, a quiz without enough different options, an answer outside them). */
export function checkItem(kind: ItemKind, raw: unknown, limits: Limits, opts: { multiline?: boolean } = {}): DraftItem | null {
  const m = opts.multiline ?? false;
  if (kind === "quiz") {
    const parsed = z
      .object({ q: text(limits.q, m), opts: z.array(text(limits.opt, false)).min(limits.minOpts).max(limits.maxOpts), ans: z.number().int().min(0), multi: z.array(z.number().int().min(0)).max(8).optional().catch(undefined), ex: optionalText(limits.ex, m), src: optionalText(limits.src, false), needsImage: z.literal(true).optional().catch(undefined) })
      .safeParse(raw);
    if (!parsed.success) return null;
    const { q, opts: options, ans, ex, src } = parsed.data;
    const more = parsed.data.needsImage ? { needsImage: true as const } : {};
    if (ans >= options.length || new Set(options.map((o) => o.toLowerCase())).size !== options.length) return null;
    // two or more right answers: each one is an option, none twice; one right answer is an ordinary question
    const right = [...new Set(parsed.data.multi ?? [])].sort((x, y) => x - y);
    if (right.some((i) => i >= options.length)) return null;
    if (right.length >= 2) return { q, a: right.map((i) => options[i]).join("; "), opts: options, ans: right[0], multi: right, ...(ex ? { ex } : {}), ...(src ? { src } : {}), ...more };
    return { q, a: options[right.length === 1 ? right[0] : ans], opts: options, ans: right.length === 1 ? right[0] : ans, ...(ex ? { ex } : {}), ...(src ? { src } : {}), ...more };
  }
  const parsed = z.object({ q: text(limits.q, m), a: text(limits.a, m), ex: optionalText(limits.ex, m), src: optionalText(limits.src, false) }).safeParse(raw);
  if (!parsed.success) return null;
  const { q, a, ex, src } = parsed.data;
  return { q, a, ...(ex ? { ex } : {}), ...(src ? { src } : {}) };
}

