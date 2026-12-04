import { z } from "zod";

const item = z.object({ t: z.string().max(300), done: z.boolean() });
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const format = { b: z.boolean().optional(), i: z.boolean().optional(), u: z.boolean().optional(), c: hex.optional(), a: z.enum(["left", "center", "right", "justify"]).optional(), f: z.enum(["gray", "blue", "green", "yellow", "red", "purple"]).optional() };
const mark = z.object({ s: z.number().int().min(0).max(20_000), e: z.number().int().min(0).max(20_000), b: z.literal(true).optional(), i: z.literal(true).optional(), u: z.literal(true).optional(), c: hex.optional(), h: hex.optional(), z: z.number().int().min(8).max(72).optional() });
const block = z.union([
  z.object({ k: z.enum(["h", "p", "quote"]), text: z.string().max(20_000), marks: z.array(mark).max(1000).optional(), ...format }),
  z.object({ k: z.literal("code"), text: z.string().max(20_000), lang: z.string().max(30).optional() }),
  z.object({ k: z.literal("check"), items: z.array(item).max(200), list: z.enum(["disc", "circle", "square", "decimal", "paren", "lower", "upper", "lroman", "uroman"]).optional(), start: z.number().int().min(0).max(9999).optional() }),
  z.object({
    k: z.literal("table"),
    rows: z.array(z.array(z.string().max(500)).min(1).max(8)).min(1).max(30),
    widths: z.array(z.number().int().min(40).max(1200)).max(8).optional(),
    marks: z.array(z.array(z.array(mark).max(500)).max(8)).max(30).optional(),
  }),
]);
const iso = z.string().max(40).refine((v) => !Number.isNaN(Date.parse(v)), { message: "Thời gian không hợp lệ." });

/** The fields of a note the browser may send (the category is its uuid, or null for Hộp thư). */
export const noteFields = {
  categoryId: z.uuid().nullable(),
  title: z.string().max(300),
  pinned: z.boolean(),
  draft: z.string().max(20_000),
  blocks: z.array(block).max(500),
};

export const createNoteBody = z.object({
  id: z.uuid().optional(),
  categoryId: noteFields.categoryId.default(null),
  title: noteFields.title.default(""),
  pinned: noteFields.pinned.default(false),
  draft: noteFields.draft.default(""),
  blocks: noteFields.blocks.default([]),
  source: z.enum(["manual", "gmail"]).default("manual"),
});

/** A change: any of the fields (blocks replaces the whole list), and the `updatedAt` the browser last saw, to catch two tabs editing. */
export const patchNoteBody = z
  .object({
    categoryId: noteFields.categoryId.optional(),
    title: noteFields.title.optional(),
    pinned: noteFields.pinned.optional(),
    draft: noteFields.draft.optional(),
    blocks: noteFields.blocks.optional(),
    updatedAt: z.string().max(40).optional(),
  })
  .refine((b) => Object.keys(b).some((k) => k !== "updatedAt" && (b as Record<string, unknown>)[k] !== undefined), { message: "Không có gì để đổi." });

export const importNotesBody = z.object({
  notes: z
    .array(z.object({ localId: z.string().max(80), ...noteFields, source: z.enum(["manual", "gmail"]).default("manual"), archivedAt: iso.nullable().optional(), deletedAt: iso.nullable().optional() }))
    .max(100),
});

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, { message: "Màu không hợp lệ." });
export const createCategoryBody = z.object({ id: z.uuid().optional(), name: z.string().max(200), color: color.optional() });
export const importCategoriesBody = z.object({ categories: z.array(z.object({ localId: z.string().max(80), name: z.string().max(200), color: color.optional() })).max(100) });
/** Renames and/or recolors a category. */
export const patchCategoryBody = z
  .object({ name: z.string().max(200).optional(), color: color.optional() })
  .refine((b) => b.name !== undefined || b.color !== undefined, { message: "Không có gì để đổi." });
