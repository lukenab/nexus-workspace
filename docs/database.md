# Database (Postgres on Neon) and many users

Status: **the foundation is in place; the screens still use `localStorage`.** The schema, the per-person data layer, row level security, the first-login sample data and the sign-in wiring exist and are tested. Moving each store (plan, notes, habits, streak, settings) from `localStorage` to this layer is the next step. Without `DATABASE_URL` the app behaves exactly as before.

## How people are kept apart (three locks)

1. **Session.** `requireUser()` (`src/lib/auth/require-user.ts`) reads the signed-in person from the session cookie and returns `{ userId }`, or throws a 401. A route handler or server action calls it first. The id is never read from a body, query string or path parameter.
2. **Data layer.** Every function in `src/db/repos/*` takes `userId` as its first argument after `db`, filters by `user_id`, and updates or deletes with `WHERE id = $id AND user_id = $userId`. A row that is not the person's comes back as `null` / `false` (answer 404, the same whether it exists or not). A client id that is not a uuid is "not found" too.
3. **Row level security.** Every personal table has `ENABLE` + `FORCE ROW LEVEL SECURITY` and a policy `user_id = current_setting('app.user_id')`. Each call runs through `withUser()` (`src/db/with-user.ts`): one transaction that first sets `app.user_id` for that transaction only (`set_config(..., true)`, the same as `SET LOCAL` but with a bound value). With no user set, a policy matches nothing.

Children (subtasks, habit logs, task–note links) repeat `user_id` and point to their parent with a composite key `(user_id, id)`, so a child can never belong to somebody other than its parent. Every unique constraint includes `user_id`.

## Setting it up on Neon

1. Create a Neon project and a database. Note the **owner** connection string (the default role, `neondb_owner`) and the **pooled** host (`…-pooler…`).
2. Apply the migrations with the owner connection (this creates the tables, the RLS policies and the `nexus_app` role):

   ```bash
   # bash
   DATABASE_ADMIN_URL="postgres://owner:…@…/db?sslmode=require" npm run db:migrate
   ```

   ```powershell
   # PowerShell
   $env:DATABASE_ADMIN_URL = "postgres://owner:…@…/db?sslmode=require"; npm run db:migrate
   ```

3. Give the app role a login password (the migration creates it without one, so no secret is in git):

   ```sql
   ALTER ROLE nexus_app WITH LOGIN PASSWORD '<a long random password>';
   ```

4. Set `DATABASE_URL` to the **pooled** string for `nexus_app` (`postgres://nexus_app:<password>@<pooled host>/<db>?sslmode=require`) in `.env.local` and on Vercel. `DATABASE_ADMIN_URL` is only for running migrations; do not set it on Vercel.

**The app must not connect as the owner.** The owner would bypass row level security unless the table is `FORCE`d (they are, as a second safety), but the role is the intended boundary: `nexus_app` is not the owner, is not a superuser and has no `BYPASSRLS`; it can only `SELECT/INSERT/UPDATE/DELETE` the personal tables and read or update (name, image, onboarding) its own row in `users`.

`users` rows are created only by the function `nexus_upsert_user(email, name, image)` (it runs as the owner), called at sign-in before any user id exists. Nothing else can insert into `users`.

## Sign-in

With `DATABASE_URL` set, signing in (after Google has said the address is verified) creates or updates the person's row, marks them as set up the first time and creates their empty streak and settings rows (marked by `users.onboarded_at`, claimed atomically so two simultaneous sign-ins cannot do it twice; nobody gets sample data, see docs/backend.md), and puts `users.id` in the token and the session. Without `DATABASE_URL` sign-in works as before and the session has no `user.id`.

## Working on the schema

- Edit `src/db/schema.ts`, then `npm run db:generate` to create a migration in `drizzle/`.
- A new table for personal data needs: `user_id uuid NOT NULL` referencing `users`, an index starting with `user_id`, unique constraints that include `user_id`, an entry in `USER_TABLES`, and a **new migration** that enables and forces RLS, adds the policy and grants (copy the loop in `drizzle/0001_rls.sql`). `src/db/migrations.test.ts` fails if a table has `user_id` but is missing from `USER_TABLES`, or lacks RLS or a policy.
- Tests run on PGlite (the real Postgres engine in WebAssembly, no server needed) with the same migrations, as the limited role: `npm test`. `src/db/isolation.test.ts` creates people A and B and checks that B cannot read, change or delete A's data through any repository function, and that the database itself refuses it when a query forgets its `WHERE`.

## Subjects

`subjects` (per person: `name` ≤ 30 characters, trimmed, unique ignoring case through the index `(user_id, lower(name))`; `color`; `archived_at`) replaces the plain text `plan_tasks.course` and the table `plan_courses`. `plan_tasks.subject_id` points to it with the composite key `(user_id, subject_id)`, so a task can never use somebody else's subject, and deleting a subject that is still used is refused by the database (`ON DELETE NO ACTION`). Decks and documents have no table yet; when they get one they follow the same pattern (`subject_id`, composite key).

Migrations: `0004_subjects` adds the table, the column, the keys and indexes and **copies each person's existing names into subjects** (the names the default courses had keep their old colors, the others take the 8-color palette in turn; nobody gets subjects they never had; the person is set the way the app sets it, so it also works when the owner is bound by `FORCE` row level security); `0005_drop_legacy_course` drops the old column and table; `0006_subjects_rls` adds the policy. Every statement can be run again without error (`IF NOT EXISTS`, guarded constraints, a backfill that skips itself once the old column is gone), and `src/db/subjects.test.ts` proves it: it builds the database as it was before, adds legacy data, migrates and runs the statements again. To go back, run `drizzle/rollback/0004_subjects.down.sql` by hand with the owner connection (it restores `course` and `plan_courses` from the subjects), then delete the last three rows of `drizzle.__drizzle_migrations`. `drizzle-kit generate` asks interactively when it cannot tell a rename from a drop plus a create; to avoid that, generate additions and drops as separate migrations (this is why 0004 and 0005 are separate).

Repository: `src/db/repos/subjects.ts` (`listSubjects` with the number of tasks that use each one in a single query, `createSubject`, `renameSubject`, `setSubjectColor`, `archiveSubject`, `unarchiveSubject`, `deleteSubject`). The name rules, the palette and the "still in use" refusal are enforced there, on the server; two requests creating the same name at once are settled by the unique index.

## The guest list and time zones

`allowed_emails` (`email` lower case, `role` owner|member, `gmail_beta`, `note`, `invited_at`) is who may use the Gmail trial and Spotify (not who may sign in: anybody with a verified Google account may). It is not personal data, so it has no `user_id`; instead the table is locked (row level security on and forced, no grants) and the app role reaches it only through four `SECURITY DEFINER` functions: `nexus_allowed_email()`, `nexus_allow_email()`, `nexus_disallow_email()` and `nexus_list_allowed_emails()` (`src/db/repos/allowed-emails.ts`). `user_settings.tz` is the person's IANA time zone. Migrations `0009` and `0010`, re-runnable, rollback in `drizzle/rollback/0009_allowed_emails.down.sql`. Details of who gets in: docs/auth-setup.md.

`device_keys` (0057, 0058; one row per person: `key_hash`, `created_at`, `last_used_at`) is the key of the owner's desk assistant. Only the hash is kept. RLS and policies like the other personal tables; `nexus_device_key_person(hash)` runs as the owner of the tables because the request has no person yet, and answers one person or nothing.

## Lưu trữ

`plan_tasks`, `notes` and `habits` have `archived_at` (put away; habits already had it) and `deleted_at` ("Xóa vĩnh viễn", a soft delete so that "Hoàn tác" has time), each with an index `(user_id, …)`. Decks have no table yet, so the server side covers tasks, notes and habits only. Migrations: `0007_archive` (columns and indexes) and `0008_purge_deleted` (the wipe function); both can be run again, and `drizzle/rollback/0007_archive.down.sql` undoes them (items deleted from Lưu trữ are removed for good, items only archived come back into use).

- **One scope.** `src/db/scope.ts` has `live(table)` (`archived_at IS NULL AND deleted_at IS NULL`) and `notDeleted(table)`. The repositories add it to every list, get and update of tasks, notes and habits, so an archived or deleted item is "not found" for the normal functions. `listHabits(db, user, { includeArchived: true })` also returns archived habits with their whole history, because progress and the streak keep counting a habit's past while it is put away; a deleted habit is never returned.
- **`src/db/repos/archive.ts`**, all through `withUser()`: `archiveItem` (only an item in use), `restoreItem` (only an archived one), `deleteItem` (only an archived one: it sets `deleted_at`), `undoDelete` (only within 10 seconds), `listArchive({ type, q, cursor, limit })` and `purgeDeleted`. `type` is `task`, `note` or `habit`; anything else, or an id that is not a uuid, is "not found". `listArchive` is one `UNION ALL` over the three tables, newest archived first and then kind and id (so pages are stable), 50 per page by default with a keyset cursor, a title search with `ILIKE` where `%`, `_` and `\` in the text are plain letters, the line under each title worked out at read time (so a renamed subject shows its new name), and counts per kind that ignore the search.
- **The daily wipe.** `nexus_purge_deleted(interval default '24 hours')` is `SECURITY DEFINER` (it runs as the owner), refuses less than one hour (so it cannot be used to cut the undo short), goes through the people one at a time setting `app.user_id` the way the app does (so it also works when the tables force row level security on the owner) and deletes what was deleted before the limit; subtasks, links and habit history go with it through the foreign keys, an email's link to a deleted note is just cleared. Execute is revoked from `PUBLIC` and granted to `nexus_app`. `GET /api/cron/purge-deleted` calls it once a day (`vercel.json`, 03:00 UTC). It is not a public route: Vercel sends `Authorization: Bearer <CRON_SECRET>`; without `CRON_SECRET` the route does nothing (503), a wrong or missing header is 401 and never reaches the database, and the proxy lets `/api/cron/*` through because a cron call has no session. Set `CRON_SECRET` (any long random string) on Vercel to turn it on.

## Gmail in Hộp thư

Tables (both with `user_id`, RLS and policies like the rest): `gmail_connections` (one row per person: the connected address, the **encrypted** refresh token, scope, `status` = `active` | `reauth`, `last_sync_at`, and `last_attempt_at` for the rate limit) and `gmail_items` (the latest emails: id, thread, sender, subject, extract, time, `status` = `pending` | `saved` | `skipped`, `note_id`; `UNIQUE (user_id, gmail_message_id)`). Only headers and the extract are stored, never the body. `drizzle/0003` uses `ON DELETE SET NULL (note_id)`, which needs PostgreSQL 15 or newer (Neon is).

**Who may use it.** Only the owner of the project and the people the owner switched **Gmail** on for (admin page, `allowed_emails.gmail_beta`). Every Gmail route answers 403 to anybody else (`gmailRoute`, `lib/auth/feature-access.ts`), except disconnect, so a person who loses access can still remove what was kept for them. In Hộp thư and in Cài đặt the others see the connect card with the button locked and "Liên hệ chủ Nexus để sử dụng tính năng Gmail." (`hooks/use-feature-access.ts`); that also holds for the preview (sample emails), which only the allowed people see. People who connected before this existed need the switch too.

Security: the refresh token is encrypted with AES-256-GCM (`GMAIL_TOKEN_KEY`), is decrypted only inside a sync or a disconnect, and is never put in a response or a log (errors carry a code, never a body, token or email; tests check this). The OAuth `state` is `<nonce>.<HMAC(AUTH_SECRET, userId + nonce)>` and must match an httpOnly cookie and the signed-in person. Changing requests must come from this site (`Origin` check) and, like everything, start with `requireUser()`.

| Route | What it does |
| --- | --- |
| `GET /api/gmail` | the connection state and the waiting emails |
| `GET /api/gmail/connect` | starts the OAuth round trip (read-only, offline, consent) |
| `GET /api/gmail/callback` | checks the state, stores the token encrypted, lands on `/note?gmail=connected\|denied\|error` |
| `POST /api/gmail/sync` (`?auto=1`) | fetches the 10 latest inbox emails (primary tab); at most one per person every 15 s (429); `auto` only calls Gmail when the last good sync is older than 15 minutes |
| `POST /api/gmail/disconnect` | revokes the token at Google, removes the connection and the waiting emails; notes stay |
| `POST /api/gmail/items/:id/save` · `/skip` | one email; 404 if it is not this person's waiting email |
| `POST /api/gmail/items/save-all` · `/skip-all` | all of this person's waiting emails |

"Mở trong Gmail" is a real link (new tab) built from the email's Gmail message id and the connected address: `https://mail.google.com/mail/u/<address>/#all/<message id>` (the address selects the right account when several are signed in; the state sent to the app carries both, never a token).

Rules in the code: Google saying the credentials are gone (`invalid_grant`, 401) sets `reauth` and the screens offer "Kết nối lại"; 429 and 5xx are retried with pauses (0.4 s, 1.2 s) and then reported as unavailable, without touching what is stored; a saved or skipped email never comes back; saving makes the note and marks the email saved in one transaction.

The screens use these routes only when the server is fully set up (`<html data-gmail="on">`: Gmail variables and `DATABASE_URL` present); otherwise Hộp thư runs its preview. Until the notes screens move to the database too, a saved email is also added to the notes kept in the browser (the same text the server saved), so it shows in Hộp thư at once; that copy goes away when notes are read from the server.

## Not built yet

The study decks, documents and quiz tables, and the daily limit for AI calls, are not in this schema because those features do not exist in the app yet. They follow the same rules when they arrive.
