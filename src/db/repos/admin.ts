import { sql } from "drizzle-orm";
import type { Db } from "@/db/types";

/**
 * What the admin page shows, read through two database functions (drizzle/0022, 0028) that run as the owner, because the app role may
 * not read other people's rows. Counts and e-mail addresses only: nothing a person wrote. Call these only after `requireOwner()`.
 */
export type AdminStats = { total: number; joined7d: number; joined30d: number; active1d: number; active7d: number; active30d: number };
export type AdminPerson = {
  email: string;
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
type PersonRow = { email: string; listed: boolean; role: string | null; gmail_beta: boolean; spotify: boolean; note: string; invited_at: string | Date | null; joined_at: string | Date | null; last_seen_at: string | Date | null };

const iso = (v: string | Date | null) => (v ? new Date(v).toISOString() : null);

export async function adminStats(db: Db): Promise<AdminStats> {
  const row = (await db.execute(sql`select * from nexus_admin_stats()`)).rows[0] as StatsRow;
  return { total: row.total, joined7d: row.joined_7d, joined30d: row.joined_30d, active1d: row.active_1d, active7d: row.active_7d, active30d: row.active_30d };
}

export async function adminPeople(db: Db): Promise<AdminPerson[]> {
  const rows = (await db.execute(sql`select * from nexus_admin_people()`)).rows as PersonRow[];
  return rows.map((r) => ({
    email: r.email,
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
