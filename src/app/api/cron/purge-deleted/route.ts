import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { databaseConfigured, getDb } from "@/db/client";
import { purgeDeleted } from "@/db/repos/archive";
import { sweepItemImages } from "@/db/repos/item-images";
import { purgedFileKeys } from "@/db/repos/task-files";
import { removeFilesQuietly } from "@/lib/object-store";

const NO_STORE = { "cache-control": "no-store" };

/** Same text and length, compared in constant time. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Once a day (vercel.json): wipes for good what was deleted from Lưu trữ more than 24 hours ago, for everybody (and the files of
 * the tasks among them, from the bucket), and the pictures of questions that nothing uses any more (a question removed, a picture replaced, a deck wiped for good).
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
  const db = getDb();
  const keys = await purgedFileKeys(db); // before the purge: the rows of these files go with their tasks
  const purged = await purgeDeleted(db);
  const files = await removeFilesQuietly(keys);
  // after the purge: the items of the decks wiped just now no longer use their pictures
  const images = await removeFilesQuietly(await sweepItemImages(db));
  return Response.json({ purged, files, images }, { headers: NO_STORE });
}
