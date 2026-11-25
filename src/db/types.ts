import type { ExtractTablesWithRelations } from "drizzle-orm";
import type { PgDatabase, PgTransaction } from "drizzle-orm/pg-core";
import type * as schema from "@/db/schema";

type Schema = typeof schema;

/** Any Drizzle Postgres database (node-postgres in the app, PGlite in the tests). */
export type Db = PgDatabase<any, Schema>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** What a repository function works with: a transaction on which `app.user_id` has been set. */
export type Tx = PgTransaction<any, Schema, ExtractTablesWithRelations<Schema>>; // eslint-disable-line @typescript-eslint/no-explicit-any
