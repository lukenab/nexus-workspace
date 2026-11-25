import { defineConfig } from "drizzle-kit";

/**
 * Migrations are generated from src/db/schema.ts into ./drizzle and applied with the OWNER connection
 * (DATABASE_ADMIN_URL): the app itself connects as the limited role from DATABASE_URL (see docs/database.md).
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_ADMIN_URL ?? "" },
});
