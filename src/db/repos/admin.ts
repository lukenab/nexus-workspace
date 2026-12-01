import { sql } from "drizzle-orm";
import type { Db } from "@/db/types";

/**
 * What the admin page shows, read through two database functions (drizzle/0022, 0028) that run as the owner, because the app role may
 * not read other people's rows. Counts, e-mail addresses and the names of the accounts only: nothing a person wrote. Call these only after `requireOwner()`.
 */
export type AdminStats = { total: number; joined7d: number; joined30d: number; active1d: number; active7d: number; active30d: number };
export type AdminPerson = {
  email: string;
  /** The name of the account (from Google); empty for an address that was only invited. */
  name: string;
  /** Has a row on the list that keeps the Gmail trial and Spotify choices. */
  listed: boolean;
  role: "owner" | "member" | null;
  gmailBeta: boolean;
  spotify: boolean;
  note: string;
  invitedAt: string | null;
  /** When they first signed in (null: invited, never came). */
  joinedAt: string | null;
  lastSeenAt: string | null;
};

type StatsRow = { total: number; joined_7d: number; joined_30d: number; active_1d: number; active_7d: number; active_30d: number };
type PersonRow = { email: string; name: string; listed: boolean; role: string | null; gmail_beta: boolean; spotify: boolean; note: string; invited_at: string | Date | null; joined_at: string | Date | null; last_seen_at: string | Date | null };

const iso = (v: string | Date | null) => (v ? new Date(v).toISOString() : null);

export async function adminStats(db: Db): Promise<AdminStats> {
  const row = (await db.execute(sql`select * from nexus_admin_stats()`)).rows[0] as StatsRow;
  return { total: row.total, joined7d: row.joined_7d, joined30d: row.joined_30d, active1d: row.active_1d, active7d: row.active_7d, active30d: row.active_30d };
}

export async function adminPeople(db: Db): Promise<AdminPerson[]> {
  const rows = (await db.execute(sql`select * from nexus_admin_people()`)).rows as PersonRow[];
  return rows.map((r) => ({
    email: r.email,
    name: r.name,
    listed: r.listed,
    role: r.role === "owner" ? "owner" : r.role === "member" ? "member" : null,
    gmailBeta: r.gmail_beta,
    spotify: r.spotify,
    note: r.note,
    invitedAt: iso(r.invited_at),
    joinedAt: iso(r.joined_at),
    lastSeenAt: iso(r.last_seen_at),
  }));
}

/** New accounts per day, the last `days` days (today last), a 0 for a day nobody joined. Through nexus_admin_signups (drizzle/0030). */
export type AdminSignup = { day: string; n: number };
export async function adminSignups(db: Db, days = 30): Promise<AdminSignup[]> {
  const rows = (await db.execute(sql`select day, n from nexus_admin_signups(${days}::integer)`)).rows as { day: string | Date; n: number }[];
  return rows.map((r) => ({ day: typeof r.day === "string" ? r.day.slice(0, 10) : new Date(r.day).toISOString().slice(0, 10), n: r.n }));
}

/**
 * How much each feature is used over every account (drizzle/0030): `total` made (focus: minutes, review: cards), `last7d` of them in the last
 * 7 days, `people` with any. Counts only.
 */
export type AdminUsageFeature = "tasks" | "notes" | "habits" | "decks" | "focus" | "review";
export type AdminUsage = { feature: AdminUsageFeature; total: number; last7d: number; people: number };
export async function adminUsage(db: Db): Promise<AdminUsage[]> {
  const rows = (await db.execute(sql`select feature, total, last_7d, people from nexus_admin_usage()`)).rows as { feature: AdminUsageFeature; total: string | number; last_7d: string | number; people: number }[];
  return rows.map((r) => ({ feature: r.feature, total: Number(r.total), last7d: Number(r.last_7d), people: r.people }));
}
