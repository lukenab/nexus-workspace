import { sql } from "drizzle-orm";
import { ARCHIVE_PAGE_SIZE, ARCHIVE_UNDO_GRACE_MS } from "@/config/archive";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";

/**
 * Lưu trữ on the server: put an item away, bring it back, list what is put away, delete it with a short undo, and wipe what
 * was deleted long ago. Tasks, notes, habits and decks.
 * Everything goes through withUser(), so a person only ever reaches their own rows, and the id is checked to be a uuid.
 */
export type DbArchiveType = "task" | "note" | "habit" | "deck";
export type ArchiveResult = { ok: true } | { ok: false; error: string };
export type ArchiveRow = { type: DbArchiveType; id: string; title: string; sub: string; archivedAt: string };
export type ArchivePage = { items: ArchiveRow[]; counts: Record<"all" | DbArchiveType, number>; nextCursor: string | null };

const TABLES = { task: "plan_tasks", note: "notes", habit: "habits", deck: "decks" } as const;
const NOT_FOUND: ArchiveResult = { ok: false, error: "Không tìm thấy mục này." };
const isType = (t: unknown): t is DbArchiveType => t === "task" || t === "note" || t === "habit" || t === "deck";

/** UPDATE one of the person's rows that is in the given state; ok when a row changed. */
async function change(db: Db, userId: string, type: unknown, id: string, set: string, where: string): Promise<ArchiveResult> {
  if (!isType(type) || !isUuid(id)) return NOT_FOUND;
  const table = sql.raw(TABLES[type]);
  return withUser(db, userId, async (tx) => {
    const res = await tx.execute(sql`update ${table} set ${sql.raw(set)} where id = ${id} and user_id = ${userId} and ${sql.raw(where)} returning id`);
    return res.rows.length > 0 ? { ok: true as const } : NOT_FOUND;
  });
}

/** Puts a task, note or habit away. Only an item that is in use can be archived. */
export const archiveItem = (db: Db, userId: string, type: unknown, id: string) =>
  change(db, userId, type, id, "archived_at = now()", "archived_at is null and deleted_at is null");

/** Brings it back exactly as it was (its data was never touched). */
export const restoreItem = (db: Db, userId: string, type: unknown, id: string) =>
  change(db, userId, type, id, "archived_at = null", "archived_at is not null and deleted_at is null");

/** "Xóa vĩnh viễn": only an archived item, and it is only hidden here; nexus_purge_deleted() wipes it after 24 hours. */
export const deleteItem = (db: Db, userId: string, type: unknown, id: string) =>
  change(db, userId, type, id, "deleted_at = now()", "archived_at is not null and deleted_at is null");

/** Undoes a delete made less than 10 seconds ago (a little longer than the 5.5 s the notice stays on screen). */
export const undoDelete = (db: Db, userId: string, type: unknown, id: string) =>
  change(db, userId, type, id, "deleted_at = null", `deleted_at is not null and deleted_at > now() - interval '${ARCHIVE_UNDO_GRACE_MS / 1000} seconds'`);

/** Makes a search text safe for ILIKE: its own % _ and \ are plain letters. */
const likePattern = (q: string) => `%${q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

type Raw = { type: DbArchiveType; id: string; title: string; sub: string; at: string };

function parseCursor(raw: string | null | undefined): { at: string; type: DbArchiveType; id: string } | null {
  if (!raw) return null;
  const [at, type, id] = raw.split("|");
  if (!at || !isType(type) || !isUuid(id) || Number.isNaN(Date.parse(at))) return null;
  return { at, type, id };
}

/**
 * The archived items of the person, newest archived first (then kind, then id, so the order is the same on every page), with
 * the line under each title worked out now. `q` matches the title (ILIKE). `counts` are for the tabs and ignore `q`.
 * `cursor` is the `nextCursor` of the previous page.
 */
export async function listArchive(
  db: Db,
  userId: string,
  opts: { type?: "all" | DbArchiveType; q?: string; cursor?: string | null; limit?: number } = {},
): Promise<ArchivePage> {
  const limit = Math.min(Math.max(1, Math.floor(opts.limit ?? ARCHIVE_PAGE_SIZE)), 200);
  const wanted = opts.type && opts.type !== "all" && isType(opts.type) ? opts.type : null;
  const pattern = opts.q?.trim() ? likePattern(opts.q) : null;
  const cursor = parseCursor(opts.cursor);

  return withUser(db, userId, async (tx) => {
    // `a` is the table alias of a branch: columns are qualified because some branches join subjects or categories.
    const where = (a: string, kind: DbArchiveType, title: string) => {
      const col = (name: string) => sql.raw(`${a}.${name}`);
      return sql`${col("user_id")} = ${userId} and ${col("archived_at")} is not null and ${col("deleted_at")} is null${
        pattern ? sql` and ${sql.raw(title)} ilike ${pattern} escape '\\'` : sql``
      }${wanted && wanted !== kind ? sql` and false` : sql``}`;
    };
    const union = sql`
      select 'task'::text as type, t.id, coalesce(nullif(t.title, ''), 'Việc chưa đặt tên') as title,
        coalesce(s.name, 'Việc') || case when t.status = 'done' then ' · Đã hoàn thành' else '' end as sub,
        t.archived_at as archived
      from plan_tasks t left join subjects s on s.user_id = t.user_id and s.id = t.subject_id
      where ${where("t", "task", "t.title")}
      union all
      select 'note', n.id, coalesce(nullif(n.title, ''), 'Ghi chú chưa đặt tên'),
        'Ghi chú · ' || coalesce(c.name, 'Hộp thư'), n.archived_at
      from notes n left join note_categories c on c.user_id = n.user_id and c.id = n.category_id
      where ${where("n", "note", "n.title")}
      union all
      select 'habit', h.id, coalesce(nullif(h.name, ''), 'Thói quen chưa đặt tên'),
        'Thói quen · ' || case when cardinality(h.days) = 7 then 'Mỗi ngày' else cardinality(h.days)::text || ' ngày/tuần' end, h.archived_at
      from habits h
      where ${where("h", "habit", "h.name")}
      union all
      select 'deck', d.id, coalesce(nullif(d.title, ''), 'Bộ thẻ chưa đặt tên'),
        'Bộ thẻ · ' || (select count(*) from deck_items i where i.user_id = d.user_id and i.deck_id = d.id)::text || ' thẻ', d.archived_at
      from decks d
      where ${where("d", "deck", "d.title")}`;
    const after = cursor
      ? sql` where (archived < ${cursor.at}::timestamptz) or (archived = ${cursor.at}::timestamptz and (type > ${cursor.type} or (type = ${cursor.type} and id > ${cursor.id}::uuid)))`
      : sql``;
    const res = await tx.execute(sql`select type, id, title, sub, archived::text as at from (${union}) u${after} order by archived desc, type, id limit ${limit + 1}`);
    const rows = res.rows as Raw[];
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    const counted = await tx.execute(sql`
      select 'task' as type, count(*)::int as n from plan_tasks where user_id = ${userId} and archived_at is not null and deleted_at is null
      union all select 'note', count(*)::int from notes where user_id = ${userId} and archived_at is not null and deleted_at is null
      union all select 'habit', count(*)::int from habits where user_id = ${userId} and archived_at is not null and deleted_at is null
      union all select 'deck', count(*)::int from decks where user_id = ${userId} and archived_at is not null and deleted_at is null`);
    const by = Object.fromEntries((counted.rows as { type: DbArchiveType; n: number }[]).map((r) => [r.type, Number(r.n)])) as Record<DbArchiveType, number>;
    return {
      items: page.map((r) => ({ type: r.type, id: r.id, title: r.title, sub: r.sub, archivedAt: new Date(r.at).toISOString() })),
      counts: { all: by.task + by.note + by.habit + by.deck, task: by.task, note: by.note, habit: by.habit, deck: by.deck },
      nextCursor: rows.length > limit && last ? `${last.at}|${last.type}|${last.id}` : null,
    };
  });
}

/** Wipes for good what was deleted more than `olderThanHours` ago, for every person. Returns how many rows went. */
export async function purgeDeleted(db: Db, olderThanHours = 24): Promise<number> {
  const res = await db.execute(sql`select nexus_purge_deleted(make_interval(hours => ${Math.max(1, Math.floor(olderThanHours))})) as n`);
  return Number((res.rows[0] as { n: number }).n);
}
