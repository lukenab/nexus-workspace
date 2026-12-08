import { z } from "zod";

const iso = z.string().max(40).refine((v) => !Number.isNaN(Date.parse(v)), { message: "Thời gian không hợp lệ." });
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "Ngày không hợp lệ." });

/** One card or question with where it is in the spaced repetition (see lib/learn.ts: ease, interval in days, the day it is due). */
export const itemFields = {
  q: z.string().max(2000),
  a: z.string().max(4000),
  opts: z.array(z.string().max(500)).min(2).max(8).optional(),
  ans: z.number().int().min(0).max(7).optional(),
  /** Two or more right answers (their positions, in order, the first is `ans`); in a change, `[]` goes back to one. */
  multi: z.array(z.number().int().min(0).max(7)).max(8).optional(),
  ex: z.string().max(4000).optional(),
  ease: z.number().min(1.3).max(10),
  ivl: z.number().int().min(0).max(36_500),
  dueDate: day,
  /** Where it stands in the current pass through the deck, for the bar of the deck: 0 not done yet, 1 right, 2 wrong (left out: not recorded). */
  res: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
};
/** A question's picture: the id of one the person sent (see /api/learn-images). Not in an import of the browser's old decks (no picture was ever kept there). */
const picture = { img: z.uuid().optional() };
const itemRules = (i: { ans?: number; opts?: string[]; multi?: number[] }) =>
  (i.ans === undefined || (i.opts !== undefined && i.ans < i.opts.length)) &&
  (!i.multi || i.multi.length === 0 || (i.opts !== undefined && i.multi.length >= 2 && i.multi[0] === i.ans && i.multi.every((x, k) => x < i.opts!.length && (k === 0 || x > i.multi![k - 1]))));
const itemRuleMessage = { message: "Đáp án đúng phải là các phương án có thật, khác nhau và theo thứ tự.", path: ["ans"] };
const item = z.object({ id: z.uuid().optional(), ...itemFields, ...picture }).refine(itemRules, itemRuleMessage);
/** An item of an import: its old id (whatever the browser used) is not kept, the server makes a new one. */
const importItem = z.object({ id: z.string().max(80).optional(), ...itemFields }).refine(itemRules, itemRuleMessage);

const deckFields = { subjectId: z.uuid().nullable(), title: z.string().max(200), kind: z.enum(["cards", "quiz"]) };

export const createDeckBody = z.object({
  id: z.uuid().optional(),
  ...deckFields,
  lastAt: iso.nullable().optional(),
  paused: z.boolean().optional(),
  pausedUntil: day.nullable().optional(),
  items: z.array(item).max(500).default([]),
});

/** One more card or question in a deck that exists (the browser made it, so it sends its own id and where it starts in the schedule). */
export const addItemBody = z.object({ id: z.uuid().optional(), ...itemFields, ...picture }).refine(itemRules, itemRuleMessage);

/** A change to what is written on an item. `ex: ""` takes the explanation away. Where it is in the schedule is changed by another route (PUT). */
export const patchItemBody = z
  .object({ q: itemFields.q.optional(), a: itemFields.a.optional(), opts: itemFields.opts, ans: itemFields.ans, multi: itemFields.multi, ex: itemFields.ex, img: z.union([z.uuid(), z.literal("")]).optional() })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Không có gì để đổi." });

export const patchDeckBody = z
  .object({ title: deckFields.title.optional(), subjectId: deckFields.subjectId.optional(), lastAt: iso.nullable().optional(), paused: z.boolean().optional(), pausedUntil: day.nullable().optional() })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: "Không có gì để đổi." });

export const itemStateBody = z.object({ ease: itemFields.ease, ivl: itemFields.ivl, dueDate: itemFields.dueDate, res: itemFields.res });

/** Where many items of a deck are in the schedule at once (at most the 500 a deck can hold). */
export const itemStatesBody = z.object({ items: z.array(z.object({ id: z.uuid(), ease: itemFields.ease, ivl: itemFields.ivl, dueDate: itemFields.dueDate, res: itemFields.res })).max(500) });

export const importDecksBody = z.object({
  decks: z
    // a subject id that is not a uuid (an old one) is not the person's: the deck comes in with no subject
    .array(z.object({ localId: z.string().max(80), ...deckFields, subjectId: z.string().max(80).nullable(), lastAt: iso.nullable().optional(), items: z.array(importItem).max(500), archivedAt: iso.nullable().optional(), deletedAt: iso.nullable().optional() }))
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
    .array(z.object({ localId: z.string().max(80), name: z.string().trim().min(1).max(200), ext: z.enum(["PDF", "PPTX", "DOCX", "ẢNH"]), subjectId: z.string().max(80).nullable(), addedAt: iso.nullable().optional() }))
    .max(200),
});

const tally = z.object({ day, subjectId: z.uuid().nullable(), n: z.number().int().min(0).max(100_000), right: z.number().int().min(0).max(100_000), fresh: z.number().int().min(0).max(100_000).optional() });
export const putTallyBody = tally;
/** A subject id that is not a uuid (an old one) is skipped by the route, not a reason to refuse every day. */
export const importTallyBody = z.object({ entries: z.array(tally.extend({ subjectId: z.string().max(80).nullable() })).max(600) });

/** A picture of a question about to be sent: its size in bytes and its type (WebP, JPEG or PNG). */
export const createItemImageBody = z.object({ id: z.uuid().optional(), size: z.number().int().min(1), type: z.string().max(120) });
