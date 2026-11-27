import { and, desc, eq, lt, sql } from "drizzle-orm";
import { aiJobs, aiSpend, aiUsage, userSettings } from "@/db/schema";
import type { Db } from "@/db/types";
import { isUuid, withUser } from "@/db/with-user";

/**
 * The server side of the AI features: how many times a person used each one today (the daily limit), the tokens everybody used
 * this month (the monthly budget), the person's consent, and the jobs that make cards in the background.
 * "Today" is the day in Ho Chi Minh City, like the rest of the app.
 */

export type AiKind = "deck" | "explain";
export type JobStatus = "queued" | "running" | "done" | "failed";
export type JobRecord = { id: string; status: JobStatus; params: Record<string, unknown>; result: unknown; errorCode: string | null; createdAt: string; updatedAt: string };

const TODAY = sql`(now() at time zone 'Asia/Ho_Chi_Minh')::date`;
const THIS_MONTH = sql`to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM')`;

/* ---------- the daily limit ---------- */

/**
 * Takes one use of `kind` for today, unless the limit is reached: one statement, so two requests at the same moment cannot both
 * take the last one. Returns how many are used after taking it, or null when none was left.
 */
export async function reserveUse(db: Db, userId: string, kind: AiKind, limit: number): Promise<number | null> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .insert(aiUsage)
      .values({ userId, day: sql`${TODAY}`, kind, count: 1 })
      .onConflictDoUpdate({ target: [aiUsage.userId, aiUsage.day, aiUsage.kind], set: { count: sql`${aiUsage.count} + 1` }, setWhere: sql`${aiUsage.count} < ${limit}` })
      .returning({ count: aiUsage.count });
    return rows[0]?.count ?? null;
  });
}

/** Gives a use back (the work failed, so it must not count). Never goes below zero. */
export async function releaseUse(db: Db, userId: string, kind: AiKind): Promise<void> {
  await withUser(db, userId, async (tx) => {
    await tx
      .update(aiUsage)
      .set({ count: sql`greatest(${aiUsage.count} - 1, 0)` })
      .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, sql`${TODAY}`), eq(aiUsage.kind, kind)));
  });
}

/** How many times each kind was used today. */
export async function usedToday(db: Db, userId: string): Promise<Record<AiKind, number>> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .select({ kind: aiUsage.kind, count: aiUsage.count })
      .from(aiUsage)
      .where(and(eq(aiUsage.userId, userId), eq(aiUsage.day, sql`${TODAY}`)));
    const out: Record<AiKind, number> = { deck: 0, explain: 0 };
    for (const r of rows) if (r.kind === "deck" || r.kind === "explain") out[r.kind] = r.count;
    return out;
  });
}

/* ---------- tokens and the monthly budget ---------- */

/** Adds the tokens a call took to the person's day and to the month of everybody. */
export async function addTokens(db: Db, userId: string, kind: AiKind, tokens: { in: number; out: number }): Promise<void> {
  const inn = Math.max(0, Math.round(tokens.in));
  const out = Math.max(0, Math.round(tokens.out));
  await withUser(db, userId, async (tx) => {
    await tx
      .insert(aiUsage)
      .values({ userId, day: sql`${TODAY}`, kind, count: 0, tokensIn: inn, tokensOut: out })
      .onConflictDoUpdate({ target: [aiUsage.userId, aiUsage.day, aiUsage.kind], set: { tokensIn: sql`${aiUsage.tokensIn} + ${inn}`, tokensOut: sql`${aiUsage.tokensOut} + ${out}` } });
    await tx
      .insert(aiSpend)
      .values({ month: sql`${THIS_MONTH}`, tokensIn: inn, tokensOut: out })
      .onConflictDoUpdate({ target: aiSpend.month, set: { tokensIn: sql`${aiSpend.tokensIn} + ${inn}`, tokensOut: sql`${aiSpend.tokensOut} + ${out}` } });
  });
}

/** Tokens used by everybody this month (in and out together). */
export async function spentThisMonth(db: Db, userId: string): Promise<number> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select({ total: sql<number>`${aiSpend.tokensIn} + ${aiSpend.tokensOut}` }).from(aiSpend).where(eq(aiSpend.month, sql`${THIS_MONTH}`));
    return Number(row?.total ?? 0);
  });
}

/* ---------- consent ---------- */

export async function hasAiConsent(db: Db, userId: string): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select({ at: userSettings.aiConsentAt }).from(userSettings).where(eq(userSettings.userId, userId));
    return Boolean(row?.at);
  });
}

export async function giveAiConsent(db: Db, userId: string): Promise<void> {
  await withUser(db, userId, async (tx) => {
    await tx
      .insert(userSettings)
      .values({ userId, aiConsentAt: new Date() })
      .onConflictDoUpdate({ target: userSettings.userId, set: { aiConsentAt: sql`coalesce(${userSettings.aiConsentAt}, now())` } });
  });
}

/* ---------- jobs ---------- */

const KEEP_JOBS_MS = 24 * 60 * 60 * 1000;
/** A job still running after this long was lost (the function that ran it died): it is failed and its use given back. */
export const STALE_JOB_MS = 6 * 60 * 1000;

type JobRow = typeof aiJobs.$inferSelect;
const toRecord = (r: JobRow): JobRecord => ({ id: r.id, status: r.status as JobStatus, params: r.params, result: r.result ?? null, errorCode: r.errorCode, createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString() });

/** Makes a job and forgets the person's jobs older than a day (their result is the content of a document, so it does not stay). */
export async function createJob(db: Db, userId: string, params: Record<string, unknown>): Promise<JobRecord> {
  return withUser(db, userId, async (tx) => {
    await tx.delete(aiJobs).where(and(eq(aiJobs.userId, userId), lt(aiJobs.createdAt, new Date(Date.now() - KEEP_JOBS_MS))));
    const [row] = await tx.insert(aiJobs).values({ userId, params }).returning();
    return toRecord(row);
  });
}

export async function getJob(db: Db, userId: string, id: string): Promise<JobRecord | null> {
  if (!isUuid(id)) return null;
  return withUser(db, userId, async (tx) => {
    const [row] = await tx.select().from(aiJobs).where(and(eq(aiJobs.id, id), eq(aiJobs.userId, userId)));
    return row ? toRecord(row) : null;
  });
}

/** queued → running; false when the job is not queued any more (another run took it). */
export async function startJob(db: Db, userId: string, id: string): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .update(aiJobs)
      .set({ status: "running", updatedAt: new Date() })
      .where(and(eq(aiJobs.id, id), eq(aiJobs.userId, userId), eq(aiJobs.status, "queued")))
      .returning({ id: aiJobs.id });
    return rows.length > 0;
  });
}

/** Ends a job that is still queued or running; false when it had already ended (so a late answer cannot overwrite a failure). */
export async function endJob(db: Db, userId: string, id: string, end: { status: "done"; result: unknown } | { status: "failed"; errorCode: string }): Promise<boolean> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx
      .update(aiJobs)
      .set(end.status === "done" ? { status: "done", result: end.result, errorCode: null, updatedAt: new Date() } : { status: "failed", errorCode: end.errorCode, result: null, updatedAt: new Date() })
      .where(and(eq(aiJobs.id, id), eq(aiJobs.userId, userId), sql`${aiJobs.status} in ('queued', 'running')`))
      .returning({ id: aiJobs.id });
    return rows.length > 0;
  });
}

/** The person's most recent jobs (for tests and for noticing a job still running). */
export async function recentJobs(db: Db, userId: string, limit = 10): Promise<JobRecord[]> {
  return withUser(db, userId, async (tx) => {
    const rows = await tx.select().from(aiJobs).where(eq(aiJobs.userId, userId)).orderBy(desc(aiJobs.createdAt)).limit(limit);
    return rows.map(toRecord);
  });
}
