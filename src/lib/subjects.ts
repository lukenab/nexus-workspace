import { SUBJECT_MESSAGES, SUBJECT_NAME_MAX, SUBJECT_PALETTE } from "@/config/subjects";
import type { Subject } from "@/types/subjects";

/** Trims and collapses runs of spaces ("  Toán   rời rạc " → "Toán rời rạc"). */
export const normalizeSubjectName = (raw: string) => raw.trim().replace(/\s+/g, " ");

const key = (name: string) => normalizeSubjectName(name).normalize("NFC").toLowerCase();

export type NameCheck = { ok: true; name: string } | { ok: false; error: string };

/**
 * Rules for a subject name, the same on the client and the server: not empty, at most 30 characters, not “Cá nhân”
 * (the label of "no subject"), and not the same as another subject ignoring case. `exceptId` is the subject being renamed.
 */
export function checkSubjectName(raw: string, subjects: Pick<Subject, "id" | "name">[], exceptId?: string): NameCheck {
  const name = normalizeSubjectName(raw);
  if (!name) return { ok: false, error: SUBJECT_MESSAGES.empty };
  if ([...name].length > SUBJECT_NAME_MAX) return { ok: false, error: SUBJECT_MESSAGES.tooLong };
  if (key(name) === key("Cá nhân")) return { ok: false, error: SUBJECT_MESSAGES.reserved };
  if (subjects.some((s) => s.id !== exceptId && key(s.name) === key(name))) return { ok: false, error: SUBJECT_MESSAGES.duplicate };
  return { ok: true, name };
}

export const isPaletteColor = (color: string) => (SUBJECT_PALETTE as readonly string[]).includes(color);

/** Color of the next new subject: the palette in turn. */
export const nextSubjectColor = (count: number): string => SUBJECT_PALETTE[count % SUBJECT_PALETTE.length];

/** The color after `current` in the palette (the round button in Cài đặt); the first one when it is not in the palette. */
export function cycleColor(current: string): string {
  const i = (SUBJECT_PALETTE as readonly string[]).indexOf(current);
  return SUBJECT_PALETTE[(i + 1) % SUBJECT_PALETTE.length];
}

export const activeSubjects = (subjects: Subject[]) => subjects.filter((s) => !s.archivedAt);
export const archivedSubjects = (subjects: Subject[]) => subjects.filter((s) => s.archivedAt);

/** Subject by id; null for "no subject" and for an id that is gone. */
export const subjectById = (subjects: Subject[], id: string | null | undefined): Subject | null =>
  (id ? subjects.find((s) => s.id === id) : undefined) ?? null;

/* ---------- colors of a subject's pill ---------- */

type Rgb = [number, number, number];
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: Rgb, b: Rgb, weightOfA: number): Rgb => [0, 1, 2].map((i) => a[i] * weightOfA + b[i] * (1 - weightOfA)) as Rgb;
const luminance = ([r, g, b]: Rgb) => {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
/** WCAG contrast ratio of two colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(toRgb(a)), luminance(toRgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
/** How much of the subject's color the pill background has (the rest is white): about 15% like the tinted look in the design. */
const TINT = 0.16;

/**
 * Colors of a subject's pill. Like the other plan pills it is light in both themes: a faint tint of the subject's color
 * with the text in the same color made darker until it reads at 4.5:1 (WCAG AA).
 */
export function pillColors(color: string): { bg: string; fg: string } {
  const base = toRgb(color);
  const bg = toHex(mix(base, WHITE, TINT));
  let fg = color;
  for (let t = 0; t <= 1 && contrast(fg, bg) < 4.5; t += 0.05) fg = toHex(mix(base, BLACK, 1 - t));
  return { bg, fg };
}

/* ---------- how much data a subject has ---------- */

type Owned = { subjectId: string | null; deletedAt?: string | null };
export type SubjectUsage = { decks: number; docs: number; tasks: number; total: number };

/** Items that point to a subject (archived ones count, items waiting to be wiped do not). Documents have no archive. */
export function subjectUsage(id: string, data: { tasks: Owned[]; decks: Owned[]; docs: Owned[] }): SubjectUsage {
  const count = (items: Owned[]) => items.filter((i) => i.subjectId === id && !i.deletedAt).length;
  const decks = count(data.decks);
  const docs = count(data.docs);
  const tasks = count(data.tasks);
  return { decks, docs, tasks, total: decks + docs + tasks };
}
