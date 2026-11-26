import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { databaseConfigured, getDb } from "@/db/client";
import { purgeDeleted } from "@/db/repos/archive";

const NO_STORE = { "cache-control": "no-store" };

/** Same text and length, compared in constant time. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Once a day (vercel.json): wipes for good what was deleted from Lưu trữ more than 24 hours ago, for everybody.
 * Not a public route: Vercel sends `Authorization: Bearer <CRON_SECRET>`; without CRON_SECRET set here nothing runs (503),
 * and a wrong or missing header gets 401 without touching the database. The proxy lets /api/cron/* through because a cron
 * call has no session; this check is what protects it.
 */
export async function GET(req: Request) {
  await connection();
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "not_configured" }, { status: 503, headers: NO_STORE });
  if (!sameSecret(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  if (!databaseConfigured()) return Response.json({ error: "no_database" }, { status: 503, headers: NO_STORE });
  const purged = await purgeDeleted(getDb());
  return Response.json({ purged }, { headers: NO_STORE });
}
