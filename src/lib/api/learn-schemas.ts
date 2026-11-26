import { z } from "zod";

const iso = z.string().max(40).refine((v) => !Number.isNaN(Date.parse(v)), { message: "Thời gian không hợp lệ." });
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Ngày không hợp lệ." });

/** One card or question with where it is in the spaced repetition (see lib/learn.ts: ease, interval in days, the day it is due). */
export const itemFields = {
  q: z.string().max(2000),
  a: z.string().max(4000),
  opts: z.array(z.string().max(500)).min(2).max(8).optional(),
  ans: z.number().int().min(0).max(7).optional(),
  ex: z.string().max(4000).optional(),
  ease: z.number().min(1.3).max(10),
  ivl: z.number().int().min(0).max(36_500),
  dueDate: day,
};
const item = z
  .object({ id: z.uuid().optional(), ...itemFields })
  .refine((i) => i.ans === undefined || (i.opts !== undefined && i.ans < i.opts.length), { message: "Đáp án đúng phải là một trong các phương án.", path: ["ans"] });

const deckFields = { subjectId: z.uuid().nullable(), title: z.string().max(200), kind: z.enum(["cards", "quiz"]) };

export const createDeckBody = z.object({
  id: z.uuid().optional(),
  ...deckFields,
  lastAt: iso.nullable().optional(),
  items: z.array(item).max(500).default([]),
});

export const patchDeckBody = z
  .object({ title: deckFields.title.optional(), subjectId: deckFields.subjectId.optional(), lastAt: iso.nullable().optional() })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Không có gì để đổi." });

export const itemStateBody = z.object({ ease: itemFields.ease, ivl: itemFields.ivl, dueDate: itemFields.dueDate });

export const importDecksBody = z.object({
  decks: z
    .array(z.object({ localId: z.string().max(80), ...deckFields, lastAt: iso.nullable().optional(), items: z.array(item).max(500), archivedAt: iso.nullable().optional(), deletedAt: iso.nullable().optional() }))
    .max(50),
});

export const createDocumentBody = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(200),
  subjectId: z.uuid().nullable().default(null),
  /** The size in bytes of the file about to be sent, and its type as the browser reports it. */
  size: z.number().int().min(1),
  type: z.string().max(120).default(""),
});

export const importDocumentsBody = z.object({
  documents: z
    .array(z.object({ localId: z.string().max(80), name: z.string().trim().min(1).max(200), ext: z.enum(["PDF", "PPTX", "DOCX", "ẢNH"]), subjectId: z.uuid().nullable(), addedAt: iso.nullable().optional() }))
    .max(200),
});

const tally = z.object({ day, subjectId: z.uuid().nullable(), n: z.number().int().min(0).max(100_000), right: z.number().int().min(0).max(100_000) });
export const putTallyBody = tally;
export const importTallyBody = z.object({ entries: z.array(tally).max(600) });
