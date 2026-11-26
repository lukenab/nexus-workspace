import type * as SentryTypes from "@sentry/nextjs";
import { scrubEvent } from "@/lib/observability";

/** Starts Sentry on the server, but only when SENTRY_DSN is set. Nothing personal is sent: Sentry does not collect personal data unless told to, and every event is scrubbed again (lib/observability.ts). */
export async function register() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || process.env.NEXT_RUNTIME !== "nodejs") return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn,
    tracesSampleRate: 0,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    beforeSend: (event) => scrubEvent(event),
  });
}

/** Errors thrown while rendering or in a route are reported with the request details removed. */
export async function onRequestError(...args: Parameters<typeof SentryTypes.captureRequestError>) {
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
}
