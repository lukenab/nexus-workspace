/**
 * Changing the case of text (the "Aa" menu of the note toolbar): the letters themselves change, not only how they are drawn, so the
 * text is the same length as before and the marks (bold, color, size) of the note stay where they are: a letter whose upper or lower
 * case is more than one letter (ß) is left as it is.
 */
export type CaseMode = "upper" | "lower" | "title";

const isWordChar = (ch: string | undefined) => ch !== undefined && /[\p{L}\p{N}'’]/u.test(ch);

const same = (ch: string, to: string) => (to.length === ch.length ? to : ch);

/** The text in capitals, in small letters, or with a capital at the start of every word (and small letters after it). */
export function convertCase(text: string, mode: CaseMode): string {
  const chars = Array.from(text);
  return chars
    .map((ch, i) => {
      if (mode === "upper") return same(ch, ch.toUpperCase());
      if (mode === "lower") return same(ch, ch.toLowerCase());
      return same(ch, isWordChar(chars[i - 1]) ? ch.toLowerCase() : ch.toUpperCase());
    })
    .join("");
}

/** `text` with the characters from `s` to `e` changed (the whole text when nothing is selected, `s` = `e`). */
export function convertCaseRange(text: string, s: number, e: number, mode: CaseMode): string {
  if (s === e) return convertCase(text, mode);
  const from = Math.max(0, Math.min(s, e));
  const to = Math.min(text.length, Math.max(s, e));
  return text.slice(0, from) + convertCase(text.slice(from, to), mode) + text.slice(to);
}
