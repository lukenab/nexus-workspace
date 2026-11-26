import { and, isNull, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";

type Lifecycle = { archivedAt: PgColumn; deletedAt: PgColumn };

/**
 * "In use": not put away (archived_at) and not deleted (deleted_at). Every query that feeds a page, a search or a statistic
 * adds this one condition, so nothing archived can leak back in by forgetting it in one place.
 */
export const live = (t: Lifecycle): SQL => and(isNull(t.archivedAt), isNull(t.deletedAt)) as SQL;

/** Not deleted, archived or not (a habit's history still counts for progress while it is put away). */
export const notDeleted = (t: Pick<Lifecycle, "deletedAt">): SQL => isNull(t.deletedAt);
