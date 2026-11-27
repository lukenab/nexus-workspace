import { z } from "zod";

/**
 * What a card or a question must look like, whoever made it: the AI, an import or the person typing. One place, so the three agree.
 * `checkItem` takes what was given (any shape) and returns the clean item, or null when it cannot be used.
 */

export type DraftItem = { q: string; a: string; ex?: string; src?: string; opts?: string[]; ans?: number };
export type ItemKind = "cards" | "quiz";

export type Limits = { q: number; a: number; opt: number; ex: number; src: number; minOpts: number; maxOpts: number };
/** What the AI is asked for: short, one idea each, always four options. */
export const AI_LIMITS: Limits = { q: 300, a: 600, opt: 200, ex: 400, src: 60, minOpts: 4, maxOpts: 4 };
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
      .object({ q: text(limits.q, m), opts: z.array(text(limits.opt, false)).min(limits.minOpts).max(limits.maxOpts), ans: z.number().int().min(0), ex: optionalText(limits.ex, m), src: optionalText(limits.src, false) })
      .safeParse(raw);
    if (!parsed.success) return null;
    const { q, opts: options, ans, ex, src } = parsed.data;
    if (ans >= options.length || new Set(options.map((o) => o.toLowerCase())).size !== options.length) return null;
    return { q, a: options[ans], opts: options, ans, ...(ex ? { ex } : {}), ...(src ? { src } : {}) };
  }
  const parsed = z.object({ q: text(limits.q, m), a: text(limits.a, m), ex: optionalText(limits.ex, m), src: optionalText(limits.src, false) }).safeParse(raw);
  if (!parsed.success) return null;
  const { q, a, ex, src } = parsed.data;
  return { q, a, ...(ex ? { ex } : {}), ...(src ? { src } : {}) };
}

/** A key to tell whether two questions are the same one: case, accents and punctuation do not count. */
export const foldKey = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
