import { sql } from "drizzle-orm";
import { feedback } from "@/db/schema";
import type { FeedbackCategory, FeedbackStatus } from "@/config/feedback";
import type { Db } from "@/db/types";
import { withUser } from "@/db/with-user";

/** "Feedback Nexus": a message a person sends from the sidebar. The owner of the project reads them on the admin page. */
export const FEEDBACK_MAX = 2000;
const PAGE_MAX = 200;

export type FeedbackItem = { id: string; email: string; name: string | null; message: string; page: string; category: FeedbackCategory; status: FeedbackStatus; createdAt: string };
type Row = { id: string; email: string; name: string | null; message: string; page: string; category: FeedbackCategory; status: FeedbackStatus; created_at: string | Date };

/** Saves a message for the person (their id comes from the session). The text is trimmed; the page is where they were. */
export async function addFeedback(db: Db, userId: string, input: { message: string; page?: string }): Promise<void> {
  const message = input.message.trim().slice(0, FEEDBACK_MAX);
  const page = (input.page ?? "").trim().slice(0, PAGE_MAX);
  await withUser(db, userId, (tx) => tx.insert(feedback).values({ userId, message, page }));
}

/** Everybody's messages, newest first (at most 200), through a database function that runs as the owner. Call only after `requireOwner()`. */
export async function adminFeedback(db: Db): Promise<FeedbackItem[]> {
  const rows = (await db.execute(sql`select * from nexus_admin_feedback()`)).rows as Row[];
  return rows.map((r) => ({ id: r.id, email: r.email, name: r.name, message: r.message, page: r.page, category: r.category, status: r.status, createdAt: new Date(r.created_at).toISOString() }));
}

/** Removes one message; false when it is not there. Call only after `requireOwner()`. */
export async function adminDeleteFeedback(db: Db, id: string): Promise<boolean> {
  const row = (await db.execute(sql`select nexus_admin_delete_feedback(${id}::uuid) as ok`)).rows[0] as { ok: boolean } | undefined;
  return row?.ok === true;
}

/** Sorts one message and/or says where the owner is with it (what is not given stays as it is); false when it is not there. Call only after `requireOwner()`. */
export async function adminUpdateFeedback(db: Db, id: string, change: { category?: FeedbackCategory; status?: FeedbackStatus }): Promise<boolean> {
  const row = (await db.execute(sql`select nexus_admin_update_feedback(${id}::uuid, ${change.category ?? null}, ${change.status ?? null}) as ok`)).rows[0] as { ok: boolean } | undefined;
  return row?.ok === true;
}
