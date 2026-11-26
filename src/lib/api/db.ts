import { databaseConfigured, getDb } from "@/db/client";
import { ApiError } from "@/lib/api/errors";
import type { Db } from "@/db/types";

/** The database for a route handler; without DATABASE_URL (local development with no server) the answer is 503 "unavailable". */
export function dbOrUnavailable(): Db {
  if (!databaseConfigured()) throw new ApiError("unavailable");
  return getDb();
}
