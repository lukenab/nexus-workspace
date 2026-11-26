/**
 * Error reporting. Sentry gets the error only when SENTRY_DSN is set; otherwise this does nothing. It is told WHERE something
 * failed, never who it happened to or what they were doing: no ids, e-mails, bodies, cookies or document text (the event is
 * scrubbed again before it leaves, see scrubEvent). Server side only.
 */
export type ErrorContext = { where: string };

/** Removes what must never reach Sentry from an event: the user, cookies, headers, query string and request body. */
export function scrubEvent<T extends { user?: unknown; request?: { cookies?: unknown; headers?: unknown; data?: unknown; query_string?: unknown }; extra?: Record<string, unknown> }>(event: T): T {
  delete event.user;
  if (event.request) {
    delete event.request.cookies;
    delete event.request.headers;
    delete event.request.data;
    delete event.request.query_string;
  }
  if (event.extra) {
    for (const key of Object.keys(event.extra)) if (key !== "where") delete event.extra[key];
  }
  return event;
}

export function captureError(error: unknown, context: ErrorContext): void {
  if (!process.env.SENTRY_DSN) return;
  // Loaded when needed so that the Sentry code is not part of every route that can fail.
  void import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error, { extra: { where: context.where } })).catch(() => undefined);
}
