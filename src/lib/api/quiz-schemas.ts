import { z } from "zod";

const small = z.number().int().min(0).max(100_000);

/** What a round of multiple choice written down looks like (lib/quiz-save.ts): the limits keep one row small, and the shape is checked so that nothing else is stored. */
export const savedRunBody = z.object({
  state: z.object({
    v: z.literal(1),
    deckId: z.uuid(),
    title: z.string().max(300),
    mode: z.enum(["quick", "spaced"]),
    reshuffle: z.boolean(),
    review: z.boolean(),
    options: z.object({ shuffle: z.boolean(), hardOnly: z.boolean(), reverse: z.boolean() }),
    scope: z.enum(["all", "due", "hard", "wrong"]).optional(),
    savedAt: z.number().int().min(0).max(8_640_000_000_000_000),
    texts: z.array(z.string().max(4000)).max(6000),
    slots: z
      .array(z.object({ id: small, i: z.uuid(), o: z.array(small).min(2).max(8), a: z.number().int().min(0).max(7), q: z.number().int().min(-1).max(100_000), p: z.number().int().min(-1).max(7), m: z.array(z.number().int().min(0).max(7)).min(2).max(8).optional(), ps: z.array(z.number().int().min(0).max(7)).min(1).max(8).optional() }))
      .max(3000),
    pos: small,
    nextId: small,
    items: z.record(z.uuid(), z.tuple([small, z.union([z.literal(0), z.literal(1), z.literal(2)]), z.number().int().min(0).max(10), z.union([z.literal(0), z.literal(1)])])).refine((r) => Object.keys(r).length <= 3000, { message: "Quá nhiều thẻ." }),
  }),
});

/** Where a round of flashcards stopped (lib/flash-save.ts): the cards still to go through, where the person is, what was graded. */
export const savedFlashBody = z.object({
  state: z.object({
    v: z.literal(1),
    kind: z.literal("cards"),
    deckId: z.uuid(),
    title: z.string().max(300),
    review: z.boolean(),
    savedAt: z.number().int().min(0).max(8_640_000_000_000_000),
    queue: z.array(z.uuid()).max(6000),
    pos: small,
    right: small,
    again: z.array(z.uuid()).max(3000),
    graded: z.record(z.string().regex(/^\d+$/), z.number().int().min(0).max(3)).refine((r) => Object.keys(r).length <= 6000, { message: "Quá nhiều thẻ." }),
  }),
});
