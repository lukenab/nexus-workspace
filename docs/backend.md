# Backend foundation

What every server module is built on. The modules themselves (Kế hoạch, Ghi chú, Thói quen, Học tập, …) move from the browser to the server one at a time on top of this.

## A route, step by step

Every data route is written with `apiRoute()` (`src/lib/api/route.ts`), so no step can be forgotten:

```ts
export function GET(req: Request) {
  return apiRoute(req, {}, async ({ userId }) => {
    const { limit, cursor } = parseQuery(req, pageQuery);
    return listThings(getDb(), userId, { limit, cursor });   // returned data is sent as JSON
  });
}
export function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return apiRoute(req, { mutates: true }, async ({ userId }) => {
    const id = parseId((await params).id);
    const body = await parseBody(req, thingPatch);          // Zod: 400 for bad JSON, 422 for a body that does not fit
    return updateThing(getDb(), userId, id, body);          // NotFoundError → 404, the same for "not yours"
  });
}
```

In this order it: waits for the request (`connection()`), refuses a change from another site (`mutates`, Origin check, 403), runs `requireUser()` (401; `owner: true` runs `requireOwner()`: 403 unless `OWNER_EMAIL`; `public: true` skips the session and counts per IP), applies the rate limit (429 with `Retry-After`), runs the handler, and turns any error into the one shape. The person's id comes from the session only; nothing in the request can set it.

**Errors** are always `{ "error": { "code", "message", "fields"? } }`, the message in Vietnamese and never a detail of the inside (`src/lib/api/errors.ts`). Codes: `bad_request` 400, `unauthorized` 401, `forbidden` 403, `not_found` 404 (also for another person's row), `conflict` 409, `validation` 422 (with `fields`), `rate_limited` 429, `unavailable` 503, `internal` 500 (reported to Sentry, answered generically).

**Lists** take `?limit=` (default 50, at most 100) and `?cursor=`; search uses `ILIKE` with `%`, `_` and `\` treated as plain text. **Two tabs editing**: the client sends the `updatedAt` it saw and `assertFresh()` answers 409 when the row has changed since. Ids in paths go through `parseId()` (a uuid, or "not found").

The browser side: `apiFetch()` (`src/lib/api/client.ts`) calls these routes and throws `ApiClientError` with the server's own message; `QueryProvider` (TanStack Query) wraps the app; a 4xx is not retried, a network or server failure is, twice. Zustand keeps screen state only.

## Rate limits

`src/config/api.ts`: crud 120/min, ai 5/min, gmail 10/min per person; public routes 30/min per IP address. Counted by Upstash Redis when `UPSTASH_REDIS_REST_URL` and `_TOKEN` are set (shared by every instance); otherwise in memory, which is fine for development and tests but means each server instance counts for itself. If the counter fails the request is let through and the failure reported: a broken counter must not take the app down.

## Errors and logs

`SENTRY_DSN` switches Sentry on (`src/instrumentation.ts`, server side). Reports say where something failed (`POST /api/notes`), never who or what: no user, cookies, headers, query string or body (`scrubEvent`, tested). Without the variable nothing is sent. Do not log e-mails, tokens or document text anywhere.

## Time zones

`user_settings.tz` (default `Asia/Ho_Chi_Minh`, validated). `dayKeyInZone(now, tz, boundaryHour)` in `src/lib/tz.ts` is the one meaning of "hôm nay" (`boundaryHour 4` is the streak's 04:00 day). The server uses it from the start; each module moves its client code to it when it moves to the server.

## New people start empty

`onboardUser()` only marks the person as set up and creates their empty streak and settings rows. No sample tasks, notes, habits or subjects. Sample data for development is `npm run db:seed -- you@example.com` (refuses in production). The browser-side sample data that the screens still create themselves goes away module by module as each one moves to the server.

## Running elsewhere (not Vercel)

`next.config.ts` has `output: "standalone"` and there is a `Dockerfile`:

```
docker build -t nexus .
docker run --rm -p 3000:3000 --env-file .env.local nexus
```

Everything is configured by environment variables (`.env.example`); migrations are run with `npm run db:migrate` and `DATABASE_ADMIN_URL` from any machine that can reach the database. `GET /api/health` answers `{"ok":true}` for health checks (the image has a `HEALTHCHECK`). The only Vercel-specific file is `vercel.json` (region `sin1`, next to the Neon database in Singapore, and the daily cron, which any scheduler can replace by calling the route with `Authorization: Bearer <CRON_SECRET>`). The Dockerfile has not been built in CI; build it once before relying on it.

## CI

`.github/workflows/ci.yml` runs on every pull request and on `main`: lint, `tsc --noEmit`, the tests (the database ones use PGlite, no server) and the build.
