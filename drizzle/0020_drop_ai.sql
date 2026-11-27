DROP TABLE IF EXISTS "ai_jobs" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "ai_spend" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "ai_usage" CASCADE;--> statement-breakpoint
ALTER TABLE "user_settings" DROP COLUMN IF EXISTS "ai_consent_at";