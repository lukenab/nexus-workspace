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

## Subjects on the server (the first module moved)

Routes (all through `apiRoute`, so session, Origin check, rate limit and the one error shape apply; `DATABASE_URL` unset answers 503):

| Route | What it does |
| --- | --- |
| `GET /api/subjects` | `{ userId, subjects: [{ id, name, color, archivedAt, createdAt, usage: { tasks } }] }` |
| `POST /api/subjects` | `{ id?, name, color?, archived? }` → 201 `{ subject }`. The client may send the uuid it already shows. 422 with `fields` for a bad name, id or color; 409 for a name or id already taken |
| `PATCH /api/subjects/:id` | `{ name?, color?, archived? }` (at least one) → `{ subject }`; 404 for a subject that is not the person's |
| `DELETE /api/subjects/:id` | 409 while a task still uses it (the foreign key backs this up), 404 if it is not the person's |
| `POST /api/subjects/import` | `{ items: [{ name, color?, archived? }] }` (at most 200) → the id for each name; a name the person already has returns its id, so it can be called twice without making copies |

The name rules (30 characters, not “Cá nhân”, unique ignoring case) and the palette are checked on the server whatever the browser did (`src/db/repos/subjects.ts`, tested through every route, with a second person trying to reach the first one's subjects).

**The browser keeps a copy and the server is the truth.** `stores/subjects-store.ts` still holds the subjects (persisted, so they show at once and the app works when the server cannot be reached). Once the server has been reached (`useSubjectsSync`, TanStack Query, on load and when the window regains focus) every change is shown at once and also sent to the server, one request after another so a rename cannot overtake the create it depends on. If the server refuses (say another browser took the name), only that change is put back, the person is told why with the server's own message, and nothing else they did meanwhile is lost. Ids are uuids made in the browser.

**The first sync as a person** (`lib/subjects-sync.ts`, `lib/subjects-sync-run.ts`): the subjects this browser made before they lived on the server are sent through `/import` (matched by name when the server already has them), and the tasks, decks, documents and review history that point to them are re-pointed at the server's ids. The browser remembers whom it synced with (`syncedFor`): if somebody else signs in on the same browser, what it holds is **not** imported into their account and their list is simply the server's. Tasks, decks and documents are still in the browser, so deleting a subject is refused by the browser when any of them uses it and by the server when a server task does; the server will know about all of them when those modules move.

Not done here: the settings screens show the browser copy straight away and do not show a loading or error state of their own; failures arrive as the notice described above. (`data-db="on"` on `<html>` says whether the deployment has a database; without one nothing is sent and the app stays local.)

## Tasks on the server (Kế hoạch)

| Route | What it does |
| --- | --- |
| `GET /api/me` | `{ userId, owner, access }`: who the session is, whether they are the project owner (decides who may import), and `access: { gmail, spotify }`, what the owner allowed them to use (the owner everything; without a database everything, there being no accounts to tell apart). It also notes "last seen" for the person (`touchLastSeen`: at most one write an hour, failures ignored): every page calls it when it opens, so this is how the admin page knows who was here |
| `GET /api/admin/dashboard` | Owner only: `{ signups, usage }`. `signups` = new accounts per day for the last 30 days (Vietnam time, a 0 for an empty day), `usage` = for tasks, notes, habits, decks, focus minutes and review cards: the total made, how many in the last 7 days and how many people have any. Counts only, never anything a person wrote: `nexus_admin_signups()` and `nexus_admin_usage()` (drizzle/0030, run as the owner; the second visits the people one by one, because the personal tables force row level security) |
| `GET /api/admin/overview` | Owner only (`OWNER_EMAIL`, 403 otherwise): `{ stats, people, gmailOn, ownerEmail }`. `stats` = people in total, joined in 7 and 30 days, **active** in 1, 7 and 30 days (opened the app: `users.last_seen_at`); `people` = one row per address with an account or a row in `allowed_emails` (last seen, Gmail trial, Spotify). Read through `nexus_admin_stats()` and `nexus_admin_people()` (drizzle/0022, run as the owner: the app role cannot read other people's rows). Counts and e-mail addresses only, nothing a person wrote |
| `POST /api/feedback` | "Feedback Nexus" (the box at the bottom of the sidebar): `{ message, page? }`, the message 1 to 2000 characters, at most 10 an hour per person (`feedback` bucket). Saved in `feedback` (drizzle/0023, 0024: RLS enabled but not forced, so the owner functions can read every row; a person can add and read only their own). Included in the account export, deleted with the account |
| `GET /api/admin/feedback`, `PATCH /api/admin/feedback`, `DELETE /api/admin/feedback` | Owner only. `{ items }`: the messages newest first (at most 200) with who wrote them, the page they were on, and how the owner sorted them (`category`: "", bug, idea, ui or other; `status`: new, doing or done; drizzle/0029). `PATCH { id, category?, status? }` changes one or both (422 for a value that is not allowed or nothing to change, 404 when it is not there); the person who wrote a message cannot change either, there is no UPDATE grant. The admin page filters by status, category, page and words (`lib/feedback-filter.ts`). through `nexus_admin_feedback()`; `DELETE { id }` removes one through `nexus_admin_delete_feedback()` (404 when it is not there) |
| `POST /api/admin/guests` | Owner only. `{ email, gmailBeta?, spotify? }` changes what one person may use: the Gmail trial and Spotify (drizzle/0028). What is not sent stays as it was; a person with no row gets one. It does not decide who may sign in (anybody with a verified Google account may) and never sets a role: the owner is whoever `OWNER_EMAIL` names. The page is `/admin` ("Quản trị", in the sidebar for the owner only) with three tabs: **Dashboard** (the number cards, new accounts per day, use of each feature, where the feedback stands, how many people have Gmail and Spotify against Spotify's limit of 5), **Người dùng** (the people: the **⋯** button of each person has the two switches) and **Góp ý** (what people wrote, with the number still new on the tab) |
| `GET /api/me/export` | Everything the person has, as one JSON download (`nexus-data-DATE.json`): tasks and subtasks, notes, habits and history, decks and items, subjects, documents (names and sizes), tallies, settings, Gmail items. Never the Gmail token or where a file is kept in the bucket (`db/repos/account.ts`, "Xuất dữ liệu" in Cài đặt) |
| `POST /api/me/delete` | `{ confirm: "XÓA" }` (any case; 422 otherwise). Deletes the account for good: Gmail access is revoked at Google (best effort, only while Gmail is on), the rows go in one statement through `nexus_delete_user()` (drizzle/0021: it runs as the owner and refuses any id but the one in the session; every personal table cascades from `users`), then the files in the bucket are removed (a file that cannot be removed is reported and left for the bucket's lifecycle rule). The browser clears its copies and signs out. The guest list (`allowed_emails`) is not personal data and stays, so the person may sign in again and start from nothing. Another device still holding the old session cookie gets errors until it signs out |
| `GET /api/tasks?scope=live|all&limit&cursor` | A page (at most 100) of the person's tasks, oldest position first (keyset on `position, id`). `scope=all` also returns archived and deleted ones, for the browser's copy. Each task carries `updatedAt` |
| `POST /api/tasks` | A task → 201 `{ task }`. The browser may send its own uuid; reusing one gives 409 |
| `PATCH /api/tasks/:id` | Only the fields that changed, plus the `updatedAt` the browser last saw. A different `updatedAt` on the server answers 409 `conflict` (the row is read with `FOR UPDATE`, so two requests cannot both pass) |
| `DELETE /api/tasks/:id` | Removes it for good (404 when it is not the person's, or already gone) |
| `POST /api/tasks/import` | **Owner only** (403 for anybody else), at most 500 tasks → `[{ localId, id }]`. Keeps archived and deleted times, drops subjects the person does not own |
| `POST /api/archive/:type/:id/:action` | `type` is task, note or habit; `action` is archive, restore, delete or undo. A step that does not apply (restoring something that is not archived, say) answers 404 |

Subtasks are one list saved with the task, and so are its links to notes (`links`, the ids of its notes; one row each in `task_note_links`; a note that is not the person's answers 404). The links are compared as a set and only real note ids are sent.

**The browser keeps a copy; the server is the truth** (`lib/tasks-sync.ts`, `lib/tasks-sync-run.ts`, `hooks/use-tasks-sync.ts`). The many places that change tasks are untouched. The engine watches the list in the plan store and, 600 ms after the last change (so typing is sent once), compares it with what the server was last known to hold (`diffTasks`): tasks to create, only the fields that changed, Lưu trữ steps (the allowed path, e.g. a task put away and deleted before the sync ran becomes archive then delete), and tasks to remove. Requests go one after another. A "too fast" answer (429) is retried twice. If the server cannot be reached the change is kept and sent again after 15 s (the person is told once); if the server refuses, the person is told why and the server's version comes back.

**Meeting the server again** (after a reload, a spell offline, edits made in the first second): the browser keeps what the server held when they last agreed (`nexus-plan-base`, written when no request is on its way) and does a three-way merge (`mergeTasks(base, local, server)`): field by field, what the person changed since the base wins and anything else is the server's; a task they removed stays removed, one removed elsewhere is gone, one made offline is kept and created, one made elsewhere is added. Without a base the server wins. What the person changed is then sent straight away.

**The first sync as a person:** the owner's tasks that only exist in this browser are imported once (the ids become the server's; links to notes are carried over). Everybody else starts with what the server has, which for a new person is nothing: their old browser copy is not sent anywhere but is kept under `nexus-plan-backup-<user or unsynced>` in this browser. A browser that last synced as somebody else never sends its tasks. Known limits: a task a non-owner creates in the second or so before the first sync finishes is dropped; the streak's list of "today's tasks" still holds the old local ids after an import. Before the tasks are synced, a link to a note that does not exist is dropped (see Notes below).

Tested through every route with PGlite (`app/api/tasks/routes.test.ts`, including a second person trying to reach the first one's tasks), the engine with fake timers (`lib/tasks-sync-run.test.ts`) and the pure diff and merge (`lib/tasks-sync.test.ts`); and end to end in a real browser against a real Postgres (import, edits, archive and undo, two tabs, a second browser, another person on the same browser).

## Notes on the server (Ghi chú)

| Route | What it does |
| --- | --- |
| `GET /api/notes?scope=live|all&limit&cursor` | A page (at most 100) of the person's notes, by id (keyset). `scope=all` also returns archived and deleted ones. Each note carries `updatedAt`, `archivedAt`, `deletedAt` |
| `POST /api/notes` | A note → 201 `{ note }`. The browser may send its own uuid (reused id: 409); `categoryId` is a category of the person or null; a category that is not theirs answers 404 |
| `PATCH /api/notes/:id` | Only the fields that changed (`categoryId`, `title`, `pinned`, `draft`, `blocks` as a whole list), plus the `updatedAt` the browser last saw: another value on the server answers 409 (the row is locked while it is checked) |
| `DELETE /api/notes/:id` | Removes it for good (the browser sends it when the 24 hours of "Xóa vĩnh viễn" are over; 404 when already gone) |
| `POST /api/notes/import` | **Owner only**, at most 100 notes a call (the browser makes several, also limited to about 180 KB each by the 256 KB body limit). Keeps archived and deleted times, drops a category that is not theirs, and gives the first note the latest `updatedAt` so the list keeps its order |
| `GET /api/note-categories`, `POST /api/note-categories` | The person's categories ("mục") in order; a new one (201) may carry its uuid. 422 for an empty name, more than 40 characters, "Hộp thư", a bad color, or a name the person already has (ignoring case) |
| `PATCH /api/note-categories/:id`, `DELETE /api/note-categories/:id` | Rename and/or recolor a category (`{ name?, color? }`, the same name rules as a new one, 422 for a name another category has); delete one (its notes, put away ones too, keep living in Hộp thư). 404 when it is not the person's. The browser sends a delete after the patches that moved its notes (`lib/notes-sync-run.ts`) |
| `POST /api/note-categories/import` | **Owner only**: matched by name, so calling it twice makes no copies |
| `/api/archive/note/:id/...` | The same Lưu trữ calls as for tasks |

**Hộp thư is no row.** A note with no category (`categoryId` null) is in Hộp thư; the browser keeps `inbox` as the first category and maps it to null. New people start with Hộp thư only: no sample notes and none of the ready-made categories (they exist only where there is no database). An email saved from the mailbox is a note with no category too: an older version made a real category named "Hộp thư" for it, which showed up twice in the list. Migration `0013_inbox_is_no_category` puts those notes back to no category and removes the category (for every person, safe to run again), and the browser ignores such a row until it has run.

**Same engine, for notes** (`lib/notes-sync.ts`, `lib/notes-sync-run.ts`, `hooks/use-notes-sync.ts`): the store is a persisted copy that sends its changes on (diff, 600 ms debounce, retry on 429, retry after 15 s when the server cannot be reached, three-way merge against `nexus-notes-base` when the browser meets the server again, backup under `nexus-notes-backup-<user or unsynced>` for anybody but the owner, a conflict says "Ghi chú này đã được sửa ở nơi khác"). Differences: a category is sent before the notes in it; a note keeps the "Sửa lần cuối" text the person saw, and a note from the server gets it from its `updatedAt` (`lib/note-edited.ts`: Vừa xong, Hôm nay, Hôm qua, N ngày trước, then the date); categories only grow (no rename or delete screen yet), so they are a union of the server's and the ones made while offline; a note whose category is gone goes to Hộp thư.

**Order of the first sync is subjects, notes, tasks** (each hook waits for the one before). The owner's notes are imported first; the tasks' links are re-pointed at the server's ids (and a link to a note that does not exist is dropped), and only then are the tasks imported. After that, a task waits for the notes engine (`settleNotes()`) before it sends, so a link never reaches the server before its note.

Known limits: a category that the server refuses (a name taken in another browser at the same moment) takes the notes made in it with it; a person who types in a note while another browser changes the same note keeps their own fields and loses the other's only for the same field (last write per field, as for tasks); the notes' blocks are saved as one list, so two people typing in different blocks of the same note in two tabs at once get the conflict notice.

Tested through every route with PGlite (`app/api/notes/routes.test.ts`, including a second person trying to reach the first one's notes and the links from tasks), the engine with fake timers (`lib/notes-sync-run.test.ts`) and the pure diff and merge (`lib/notes-sync.test.ts`); and end to end in a real browser against a real Postgres (import, edits, archive and undo, a link made in the task dialog, reload, a second browser, two tabs, another person on the same browser).

## Habits and the streak on the server (Thói quen)

| Route | What it does |
| --- | --- |
| `GET /api/habits?scope=live|all` | The person's habits, each with its whole history in `log` (`{ "YYYY-MM-DD": value }`). `scope=all` also returns archived and deleted ones (`archivedAt`, `deletedAt` only when set). No paging: a person has at most 200 habits |
| `POST /api/habits` | A habit (201), with the uuid the browser chose (reused id: 409) and the history it already has. 422 for a bad color, no days, repeated days, a target above 99, a unit over 12 characters |
| `PATCH /api/habits/:id` | Only the fields that changed (`name`, `color`, `days`, `target`, `unit`); a habit that is no longer counted loses its unit. There is **no version check** on habits: the history is per day, so two browsers ticking different days never meet, and two edits of the same field are last-write-wins |
| `PUT /api/habits/:id/logs/:day` | What was done on one day, any day (also an old one, for filling in what was forgotten); `value` 0 clears it. 404 for a day that is not a real date |
| `DELETE /api/habits/:id` | Removes it and its history for good |
| `POST /api/habits/import` | **Owner only**, at most 100 a call (the browser makes several, about 150 KB each), with the history, archive and delete times |
| `GET /api/streak`, `PUT /api/streak` | The streak as the browser computes it (`lib/streak.ts`), and when it was saved (`updatedAt`, null before the first save). One row per person, the last save wins; the body is checked field by field |
| `/api/archive/habit/:id/...` | The same Lưu trữ calls as for tasks. A habit that is only put away keeps its history, so progress and the streak keep counting it |

**One engine for the three lists.** The tasks, the notes and the habits send their changes through `lib/sync-core.ts`: it waits for a pause in the changes, asks the list what differs from what the server holds (`plan()`: steps with `apply`, `run` and `rollback`), sends one request after another, retries "too fast" answers, keeps a change and tries again after 15 s when the server cannot be reached (telling the person once), and tells the person why when the server refuses. Each list only says what to send (`lib/tasks-sync.ts`, `lib/notes-sync.ts`, `lib/habits-sync.ts`) and how to take the server's list (the first sync, the three-way merge against its `nexus-*-base`, the backup for anybody but the owner). For habits the history is merged day by day: a day the person changed here wins, anything else is the server's.

**The streak** (`lib/streak-sync-run.ts`) goes through the same engine as one step: the whole state when it differs from what the server holds. The first sync as a person: the owner's streak is sent when the server has none; everybody else keeps their own aside (`nexus-streak-backup-*`) and takes the server's. After a reload the server's streak is taken unless the person changed it here and it was not sent (compared with `nexus-streak-base`). `StreakDriver` waits (at most 10 seconds) for that before it rolls the streak over, so a browser that was closed for days never counts from an old copy. The streak remembers "done today" by id (`habit:<id>` for habits): when tasks and habits are first imported those ids are re-pointed at the server's.

**Order of the first sync:** subjects, then notes, tasks and the learn material (decks, documents, numbers: they all point to subjects); habits start with the person (they point to nothing); the streak starts after the tasks and the habits.

New people start with no habits (the demo habits exist only without a database, `seedIfNeeded`). Known limits: two browsers saving the streak at the same time keep the later one; a habit name edited in two tabs at once keeps the later one.

Tested through every route with PGlite (`app/api/habits/routes.test.ts`, with a second person trying to reach the first one's habits, history and streak), the engines with fake timers (`lib/habits-sync-run.test.ts`, `lib/streak-sync-run.test.ts`), the pure diff and merge (`lib/habits-sync.test.ts`); and end to end in a real browser against a real Postgres (import with history, ticks, a new habit, archive and undo, reload, a second browser with the same streak, another person, the same browser for another person).

## Học tập on the server (bộ thẻ, tài liệu, tiến độ)

| Route | What it does |
| --- | --- |
| `GET /api/decks?scope=live\|all` | The person's decks with their cards or questions and where each one is in the spaced repetition (`ease`, `ivl` in days, `dueDate` as a real date). `scope=all` also returns the archived and deleted ones. No paging: at most 200 decks and 500 items each |
| `POST /api/decks` | A deck with its items (201), with the uuids the browser chose (reused id: 409). A subject that is not the person's answers 404; a quiz whose right answer is not one of its options answers 422 |
| `PATCH /api/decks/:id` | `title`, `subjectId`, `lastAt` (when it was last studied). No version check: last write wins |
| `PUT /api/decks/:id/items/:itemId` | Where one item is after it was graded: `ease`, `ivl`, `dueDate` |
| `DELETE /api/decks/:id` | Removes it and its items for good |
| `POST /api/decks/import` | **Owner only**, at most 50 decks a call (about 150 KB each), with the schedule, archive and delete times. The items get new ids |
| `GET /api/learn/log`, `PUT /api/learn/log` | The numbers of Tiến độ: per day and subject how many items were reviewed and how many remembered right (last 60 days). `PUT` sets one (day, subject) to the totals the browser holds; `n` 0 removes it. One row per (person, day, subject), also for "no subject" (a unique index on `coalesce(subject_id, nil uuid)`) |
| `POST /api/learn/log/import` | **Owner only**; a day it cannot take is skipped |
| `/api/archive/deck/:id/...` | The same Lưu trữ calls as for the other lists; a deck put away keeps its schedule. `nexus_purge_deleted()` wipes a deck deleted more than 24 hours ago |
| `GET /api/task-files`, `POST /api/task-files` | Files attached to tasks in Kế hoạch and to notes in Ghi chú (table `task_files`, drizzle/0025, 0026, and 0027 for `note_id`: exactly one of `task_id` and `note_id`, so the name is older than its use). Notes and tasks each hold ten files; a note's `DELETE`, the daily purge and the account deletion remove its files from the bucket too. `GET` lists the person's ready files (`?taskId=` or `?noteId=` for one task or note). `POST { id?, taskId | noteId, name, size, type }` checks the type (PDF, DOCX, PPTX, XLSX, TXT, PNG, JPG, WEBP), the size (20 MB) and the count (10 a task; an unfinished upload counts for 15 minutes), makes the row (`uploading`) and answers 201 `{ file, upload }` with a signed address of the private bucket; 404 for a task or note that is not the person's, 422 for both or neither of taskId and noteId, 503 while R2 is not set up. Same flow as documents of Học tập |
| `POST /api/task-files/:id/complete`, `GET /api/task-files/:id/url`, `DELETE /api/task-files/:id` | `complete` looks for the file in the bucket (missing or over 20 MB: the row and the file are removed, 422); `url` is a signed address valid 5 minutes that saves the file under its own name; `DELETE` removes the row and the file. Deleting a task (`DELETE /api/tasks/:id`), the daily purge (`nexus_purged_file_keys()`) and deleting the account remove the files from the bucket too; the rows go with their task |
| `GET /api/documents`, `POST /api/documents` | The documents (a file still being uploaded is not listed). `POST` checks the name, the type (PDF, PPTX, DOCX, PNG, JPG, WEBP) and the size (at most 20 MB), makes the row (status `uploading`) and answers with a signed address to PUT the file to: `{ document, upload: { url, method, headers } }`. 503 while R2 is not set up |
| `POST /api/documents/:id/complete` | The browser says the file was sent. The server looks for it in the bucket: missing or bigger than allowed removes the document (422), otherwise it is `ready` with its real size |
| `GET /api/documents/:id/url` | A signed address valid for 5 minutes to open one of the person's documents (404 for anybody else's, or one with no file) |
| `DELETE /api/documents/:id` | Removes the row and the file |
| `POST /api/documents/import` | **Owner only**: documents noted down in the browser before (they have no file, status `nofile`) |

**The review numbers are counters**, so the browser merges them by adding: for each day and subject the result is the server's number plus what this browser added since the base. A grade is at most three small requests (the item's place in the schedule, the numbers of the day, and "last studied", which is only sent when it moved by more than five minutes). Same engine as the other lists (`lib/learn-sync-run.ts`, `lib/learn-sync.ts`, `hooks/use-learn-sync.ts`): three-way merge against `nexus-learn-base`, backup under `nexus-learn-backup-*` for anybody but the owner, a subject must be synced first. The first sync of the owner sends the decks, the documents noted down and the numbers once; the item ids are new, so the browser takes the server's list afterwards. New people start with no sample decks (`seedIfNeeded`; samples exist only without a database).

**Deviation from the first plan:** the review history is kept as daily totals (`review_tally`), not as one row per answer (`review_log`): every number on Tiến độ is a total per day and subject, and nothing needs a single answer.

### The files (Cloudflare R2)

The bucket is **private**. The browser never gets the keys: the server (`lib/object-store.ts`) makes a signed address for one file and the browser uses it directly, so a file never passes through the server.

- A key is `u/<user id>/<document id>/<safe file name>`: always under the person's id. The name is made safe (no folders, no `..`, at most 80 characters).
- Upload: `POST /api/documents` (checks, makes the row, signs a PUT valid 10 minutes for exactly that size and type) → the browser PUTs the file to R2 → `POST /api/documents/:id/complete` (the server looks at the object). Download: `GET /api/documents/:id/url` signs a GET valid 5 minutes with the file name for saving.
- Variables: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`. Without all four the document routes answer 503 ("Chưa bật tính năng tải tệp lên") and nothing else is affected.
- The bucket needs a **CORS rule** so the browser may PUT to it from the site (allowed origins: the production address and, to try it, `http://localhost:3100`; methods `PUT` and `GET`; allowed headers `Content-Type`; expose nothing). It is worth adding a **lifecycle rule** that deletes incomplete multipart uploads: a row whose upload never finished is cleared by `nexus_purge_deleted()` after a day, but its object (if any) stays until something removes it.
- Not tested against a real bucket from here (there is none yet): the signing is tested for its shape (host, path, expiry, signed headers) and the routes with a fake store.

**What one person may keep** (so the bucket's free 10 GB cannot be used up by a few people): 20 MB a file, **200 MB and 100 documents in all** (`MAX_DOCUMENT_BYTES_PER_USER`, `MAX_DOCUMENTS` in `db/repos/learn.ts`). Past that, `POST /api/documents` answers 422 with how much is used and "hãy xóa bớt". An upload that never finished stops counting after an hour. The "Xóa" button of a document row removes the row and the file, which gives the space back. Cloudflare has no hard spending cap for R2, so these limits (and a budget alert in Cloudflare) are the protection; beyond the free 10 GB R2 costs about $0.015 per GB a month.

Known limits: documents cannot be renamed or moved to another subject yet; a document is not removed from the screen when only its file is gone.

Tested through every route with PGlite and a fake store (`app/api/decks/routes.test.ts`, with a second person trying to reach the first one's decks, items, numbers and documents), the engine with fake timers (`lib/learn-sync-run.test.ts`), the pure diff and merge (`lib/learn-sync.test.ts`), the upload steps (`lib/documents-upload.test.ts`) and the signing (`lib/object-store.test.ts`); and end to end in a real browser against a real Postgres (import with schedules, a review session, a file upload answering "not set up", Lưu trữ for decks, reload, a second browser, another person, the same browser for another person).

## Writing and importing decks (Học tập)

A deck can be written by hand, imported from text or a file, and turned into multiple choice. There is no AI in it (it was built and taken out again). The pattern is Quizlet's: a name, a list of cards with a term and a definition, "Nhập" to paste many at once, and the cards are looked at before anything is kept.

- **The editor** (`components/learn/deck-editor.tsx`; "+ Bộ thẻ mới", and "Sửa bộ thẻ" in the ⋯ menu of a deck): a name, a subject, the kind (a card: term and definition, with an optional note; a question: the question, two to six options, the right one chosen, an optional explanation), "+ Thêm thẻ", a bin on each row, at most 500 items. The kind of a deck is fixed once it exists. `lib/deck-edit.ts` (pure, tested) turns the rows into items: empty rows are left out, what is wrong is named by the number on the screen ("Thẻ 3 thiếu định nghĩa."), an item keeps its id and its place in the schedule, a new one starts due today. Saving a new deck is `addDeck`; saving an existing one is `saveDeck` (`stores/learn-store.ts`).
- **Items on the server**: `POST /api/decks/:id/items` (201, the browser's own id), `PATCH` and `DELETE /api/decks/:id/items/:itemId` (`db/repos/learn.ts` `addItem`, `updateItem`, `deleteItem`). A card has no options; a question has two to eight and an answer among them; at most 500 per deck; a deck that is put away is "not found"; another person's deck or item is "not found". `PATCH` changes what is written and never the place in the schedule (that is `PUT`, as before; `ex: ""` takes an explanation away). The sync (`lib/learn-sync.ts`, `lib/learn-sync-run.ts`) sends the items added, edited (only the fields that changed) and removed in a deck the server has, and the three-way merge keeps what the browser wrote since the last agreement, takes the server's elsewhere, keeps an item made here, lets go of one taken out elsewhere, and never loses the schedule of an item reviewed here while its words were edited elsewhere.
- **Import** (`components/learn/import-panel.tsx`, `lib/deck-import.ts`, pure and tested): paste text or load a file (.txt, .csv, .tsv, .json, up to 2 MB), choose the separator between a term and its definition (Tab, comma, custom) and between cards (new line, semicolon, custom) as in Quizlet, look at the preview ("Xem trước · N mục", the lines that could not be used are counted), and "Nhập N mục" puts the cards in the editor; nothing is kept until "Lưu bộ thẻ". Fields in double quotes (as Excel and Google Sheets write them) may hold the separators and line breaks. Three shapes are recognised without choosing anything: **JSON** (the shape a chatbot can be asked to write: `{ title, kind, items: [{ q, a, ex, src }] }`, or `opts` and `ans` for a quiz; other names such as `term`/`definition` or `options`/`correct` are read too), a **table with a header row** (`question, answer, explanation`, or `question, A, B, C, D, correct, explanation`; English or Vietnamese names), and **multiple-choice text** (a question, lines `A.` `B.`, the right one marked with `*` or `(đúng)` or by an `Đáp án: B` line). A deck of cards that already has cards does not take quiz data, and the other way round. "Sao chép lời nhắc cho chatbot" copies a prompt that makes any chatbot write the JSON.
- **One set of checks** (`lib/deck-items.ts`): the import and the editor both go through `checkItem` (length, options, answer, `FULL_LIMITS`), so what is kept is clean whatever came in.
- **Multiple choice from cards** (`lib/learn.ts` `canChoose`, `buildChoices`): a deck of cards with at least four different answers has "Ôn trắc nghiệm" in its ⋯ menu; every card is asked with its own answer among three answers of other cards (never one that says the same), in a random order made once when the round starts. It is graded like a quiz (right = Nhớ, wrong = Quên) on the real card's schedule.
- Not built: reordering cards, drag and drop, importing Anki `.apkg`, exporting a deck (slice 9).

Tested with the parsers (`lib/deck-import.test.ts`, `lib/deck-edit.test.ts`), the choices (`lib/learn.test.ts`), every item route on PGlite with two people (`app/api/decks/routes.test.ts`), the diff, the merge and the engine for items (`lib/learn-sync.test.ts`, `lib/learn-sync-run.test.ts`); and end to end in a real browser against a real Postgres (a deck by hand with its errors, the three imports and the separators, a quiz from JSON, an edit reaching the server with the ids kept, a reload, multiple choice from cards, another person).

## Statuses and priorities the person adds (Trạng thái, Ưu tiên)

Three statuses (Chưa bắt đầu, Đang thực hiện, Xong) and three priorities (Cao, Trung bình, Thấp) are built in and always there. The person can add more of each, name them and give each one of ten colors (Mặc định, Xám, Nâu, Cam, Vàng, Xanh lá, Xanh lam, Tím, Hồng, Đỏ; `config/plan-options.ts`); a status also says **what it counts as** (Chưa bắt đầu, Đang thực hiện or Hoàn thành), a priority has no group because nothing is ordered by it. At most 30 of each, names up to 30 characters, never the same (ignoring case) as a built-in one or another of the same field.

- **A task keeps its built-in `status` and `prio`** (what it counts as: a task that counts as done is ticked, leaves "Chưa xong" and counts for the streak, so none of that logic changed) **and, when it uses one the person made, that option's id** in `statusKey` / `prioKey` (columns `status_key`, `prio_key` of `plan_tasks`, nullable text, migration `0014_plan_options`; the check constraints on `status` and `prio` stay). A priority the person made keeps `prio` at "mid". A task whose key points to an option that is gone, or whose `status` no longer matches the option's group, shows the built-in one of its group (`lib/plan-options.ts` `statusOf`, `prioOf`).
- **The options themselves are one small document** in `user_settings.plan_options` (`{ status: [{ id, name, color, group }], prio: [{ id, name, color }] }`), saved as a whole: `GET /api/plan-options` and `PUT /api/plan-options` (422 with the field for an empty or long name, a repeated one, one that is a built-in name, a color or group that does not exist, a bad id, or more than 30). The last save wins; saving them never touches the other settings.
- **Sync** (`lib/plan-options-sync-run.ts`, `hooks/use-plan-options-sync.ts`) is the streak's pattern through the shared engine: the whole document is sent when it differs from what the server holds; the first sync as a person sends the browser's options only when the server has none and they are not somebody else's (otherwise they are kept aside under `nexus-plan-options-backup-*` and the server's are taken); after a reload the server's are taken unless the person changed them here and it was not sent (compared with `nexus-plan-options-base`). The options point to nothing, so they start as soon as the person is known. The tasks carry their keys as two more fields of the task sync.
- **Changing an option reaches the tasks** (`stores/plan-option-actions.ts`): moving a status to another group makes the tasks that use it count as that group (the streak and "Chưa xong" follow); removing a status or a priority sends its tasks back to the built-in one with a notice saying how many; a rename or a color changes nothing else.
- **The picker** (`components/plan-table/option-picker.tsx`, used by the Môn, Trạng thái and Ưu tiên cells in the table and in the task dialog), following the pattern of Notion's status property and of Jira, Linear and ClickUp, where statuses belong to a few fixed categories: **Trạng thái** lists its options under three headings (Chưa bắt đầu, Đang thực hiện, Hoàn thành), each with its own **+** that adds a status *in that group* (so the group is chosen when it is made, not defaulted); **Ưu tiên** and **Môn** are flat lists with a box "Chọn hoặc tạo một tùy chọn" to search or type (Enter creates, or "Tạo “…”") and a visible "+ Thêm …" row at the bottom. Every option the person made has a ⋯ to edit it. Creating opens the option's panel (name, Xóa, "Tính là" for a status, the color list) and "Xong" chooses it. Subjects use the same picker: a subject can be renamed, recolored (the eight colors of the subject palette) and removed from its ⋯, with the same rules as Cài đặt → Môn học (one that has data is refused, with the reason). The built-in options cannot be edited.
- The column and the property are called **Hạn chót** (they were "Ngày giờ").

Known limits: the built-in options cannot be renamed or recolored; options cannot be put in another order (they are listed by group, then in the order they were made); two browsers changing the options at the same moment keep the later save.

Tested through the routes with PGlite (`app/api/plan-options/routes.test.ts`, with the task keys), the rules and the ten pill colors (`lib/plan-options.test.ts`, every pill reads at 4.5:1), the stores and what a change does to the tasks (`stores/plan-options-store.test.ts`), the engine (`lib/plan-options-sync-run.test.ts`) and the task sync (`lib/tasks-sync.test.ts`); and end to end in a real browser against a real Postgres (create a status and move it to Hoàn thành, a priority, a subject from the dialog, removal, the server's copy, another person).

## Focus time, when a task was done, the bell and Nhìn lại

Two small things on the server (the minutes of focus, the time a task became Xong) feed two screens that work everything out in the browser: the bell in the top bar and the page **Nhìn lại**. **None of it uses AI and nothing is sent anywhere to be worked out.**

### Minutes of focus

The Pomodoro timer records how long the person really focused: `stores/focus-store.ts` (persisted as `nexus-focus`) keeps whole minutes per day (the day starts at 04:00 Asia/Saigon, like the habits and the streak), the seconds that did not make a minute yet (`carry`) and when the running focus phase started (`openSince`). `stores/pomodoro-store.ts` opens a session when a focus phase starts or resumes and closes it when the phase is paused, reset, changed to another method or runs out; a break is never counted. A phase that ran out while the tab was closed is counted up to its own end, not to the time the tab came back, and one session never counts for more than 4 hours (a timer left over from a closed tab must not add hours; a capped session belongs to the day its counted part ended on).

- **Table `focus_tally`** (`db/schema.ts`, migrations `0015_focus` and `0016_focus_rls`): primary key `(user_id, day)`, `minutes` 1 to 1440 (a day with nothing has no row), row level security like every personal table, listed in `USER_TABLES`.
- **Routes** (`app/api/focus/route.ts`): `GET /api/focus` gives the last 60 days (`{ entries: [{ day, minutes }] }`), `PUT /api/focus` with `{ day, minutes }` sets the total of one day (422 for a bad day or a number outside 1 to 1440). Repository `db/repos/focus.ts` (`listFocus`, `setFocus`).
- **Sync** (`lib/focus-sync-run.ts`, `hooks/use-focus-sync.ts`) goes through the shared engine: a day's total is sent a moment after it changes. The minutes are a counter, so two browsers are **added**, not overwritten (`lib/focus-sync.ts` `mergeMinutes`: what this browser added since the last agreement, kept in `nexus-focus-base`, is added to what the server holds). Minutes that were on this browser for somebody else are kept aside under `nexus-focus-backup-*` and never sent. Without a database the minutes stay in the browser.

### When a task became Xong (`doneAt`)

A task carries `doneAt` (ISO time): `plan_tasks.done_at timestamptz`, nullable, migration `0017_task_done_at`. The plan store's `setStatus` stamps it when the task becomes Xong, keeps it while the task moves between statuses that all count as Xong, and clears it when the task is no longer Xong; a copy of a task starts without one. It is one more synced field of the task (`lib/tasks-sync.ts` `FIELD_KEYS`, merged field by field like the others). On the server (`db/repos/plans.ts`) a browser may send it (`doneAt` in the create, change and import bodies; 422 for a bad time), and when it does not, a change of `status` sets it: to Xong it stamps `now()` unless the task already had a time, away from Xong it clears it. **Tasks finished before the column existed have none**: they are not counted in any day of Nhìn lại (nothing is guessed from `updated_at`), and the page does not mention them.

### The bell (Thông báo)

The bell in the top bar (`components/shell/notifications-button.tsx`; the icon is `bell-ring` of lucide, the icon library of shadcn/ui, kept as a path in `ICONS.bellRing` so no dependency is added) opens a panel (`notifications-panel.tsx`): a "Hôm nay" card with the sum-up of today and a link to Nhìn lại, then **Cần xử lý** and **Thông tin**.

- **Notices are not stored.** `lib/notifications.ts` (`buildNotices`, pure and tested) works them out from the data the app already has, each time it changes (`hooks/use-notices.ts`, which reads the plan, the streak, the habits, Học tập, the minutes of focus, Gmail and the sync engines, and recomputes every minute). A notice has an id made of what it is about and the day or number (`overdue:2026-11-27`, `gmail:2026-11-27:4`), so a new day or a changed number is a new notice.
- **Seven groups**, each switched on or off in Cài đặt → Thông báo (`config/notifications.ts`, `components/settings/notify-tab.tsx`): **Việc** (N việc quá hạn naming the oldest; N việc đến hạn hôm nay; a task with a time in the next hour), **Chuỗi lửa** (a broken streak with "Khôi phục" while restores are left; sắp đứt after 20:00 when nothing was done today; mốc 7, 30, 100, 365 ngày), **Thói quen** (còn N chưa làm, after 19:00), **Học tập** (N thẻ đến hạn), **Tập trung** (goal of 2 hours reached), **Tổng kết** (hôm qua, with a link to that day; tuần này on Sunday from 18:00 and tuần trước on Monday until noon) and **Hệ thống** (changes not saved to the server for two minutes in a row, emails waiting in Hộp thư when Gmail is live, documents using 80% or more of the 200 MB quota).
- **"Cần xử lý"** (something to do) turns the **red dot** on while unread; **"Thông tin"** only shows in the panel. Closing the panel marks everything in it read (so does "Đánh dấu đã đọc"); `stores/notifications-store.ts` (persisted as `nexus-notifications`) keeps only `read` (id → when, forgotten after 3 days) and `off` (the groups switched off). They stay in this browser: a notice follows the day, not the person.
- Not built: browser push notifications, sound, and a notice for a document that failed to upload (nothing reliable to derive it from).

### Nhìn lại (`/review`)

A page in the sidebar (after Học tập). `lib/review.ts` (pure and tested) turns the stores into a **period** (a day, a week Monday to Sunday, or a calendar month; `?range=day|week|month&at=YYYY-MM-DD`, so a notice or a link can open any of them) with, per day, the tasks that became Xong that day (`doneAt`), the habits done of those due, the cards answered and remembered, and the minutes of focus; the totals, the same numbers for the same number of days of the period before (for "+3 so với tuần trước"), and the detail of each: the tasks done in it and the open ones due in it, the habits ranked by how often they were done, the cards by subject and the days that reached the focus goal. The page (`components/review/review-page.tsx`, `charts.tsx`) shows a sentence, four numbers that also choose what to look at, the days as bars (a single day is shown among the six before it), a ring and "Tất cả kết quả" (every row of tasks opens the task).

- A habit has no "created on", so it counts from its first recorded day (one with no record counts from today).
- The review numbers and the minutes are kept 60 days, so older periods are incomplete; the page says so.
- The **day summary** of the "Hôm nay" card (`lib/day-summary.ts`, `config/day-summary.ts`, `hooks/use-day-summary.ts`) is separate: a score 0 to 100 from four parts, **Việc** 40, **Thói quen** 20, **Ôn tập** 20 and **Tập trung** 20; a part with nothing to measure is left out and the others share its weight; no score in the morning with no progress; fixed Vietnamese wording picked by date.
- **Later (not built):** an optional AI layer for weekly insights, off by default. It would send only aggregates (never titles, notes or documents) and the privacy page would say so; free tiers of some providers use what they receive to improve their products, which is why it is not on by default.

Tested with fake timers and the Pomodoro store (`stores/focus-store.test.ts`), the pure merge (`lib/focus-sync.test.ts`), the engine (`lib/focus-sync-run.test.ts`), the route with PGlite and a second person (`app/api/focus/routes.test.ts`), `doneAt` through the routes (`app/api/tasks/routes.test.ts`) and the store (`stores/plan-store.test.ts`), the notices (`lib/notifications.test.ts`, `stores/notifications-store.test.ts`), the periods and totals (`lib/review.test.ts`) and the day summary (`lib/day-summary.test.ts`); and end to end in a real browser against a real Postgres (pausing the timer adds the running time and it reaches the server; the bell, its dot, reading, a group switched off, the links; ticking a task stamps and clears `doneAt` on the server; Nhìn lại in week, month and day, the address, a task opening in the plan, a phone width, another person).

## Security headers

Every response carries (`src/config/security-headers.ts`, wired in `next.config.ts`, tested): a **content security policy** (only this site, Spotify's player and API, Google profile photos and the R2 bucket for uploads; no plugins, no framing, forms only to this site and Google's sign-in), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy` that turns off camera, microphone, location, payment and USB, and `Strict-Transport-Security` (production only, without `includeSubDomains`). Scripts and styles still allow `'unsafe-inline'` because Next.js writes small inline scripts for each page and the page sets the colour theme before paint; a nonce per request would turn off static rendering. If a new feature talks to another host, add it to the policy or the browser blocks it (the console says "violates the following Content Security Policy directive").

## Rate limits

`src/config/api.ts`: crud 120/min, gmail 10/min, account (export and delete) 5/hour per person; public routes 30/min per IP address. Counted by Upstash Redis when `UPSTASH_REDIS_REST_URL` and `_TOKEN` are set (shared by every instance); otherwise in memory, which is fine for development and tests but means each server instance counts for itself. If the counter fails the request is let through and the failure reported: a broken counter must not take the app down.

## Errors and logs

**Visit counts.** On Vercel the root layout mounts Vercel Web Analytics (`components/providers/visit-analytics.tsx`, `lib/analytics.ts`): page views without cookies, counted for visitors who are not signed in as well (`/login`, `/privacy`, `/terms`). Each view is cut to the path before it is sent (no query: it can hold a task or note id), `/admin` and `/api` are never counted, and `WEB_ANALYTICS=false` switches it off. Every page view counts, also the clicks between pages inside the app (so the numbers say which pages are used most; `COUNT_ROUTE_CHANGES` in `lib/analytics.ts` turns that into "only the page that was opened"). A browser the owner uses sends nothing: it is marked (`localStorage[nx-analytics-off]`) as soon as the owner is signed in in it (the sidebar does it), there is no switch, and clearing the browser's site data undoes it. The first page view of a browser that was never used signed in as the owner (a private window, a new device) is still counted. It is only rendered when `VERCEL` is set (at build), so Docker and local runs send nothing. The script and its beacon come from the same origin (`/_vercel/insights/*`), so the content security policy needs no change. It must also be enabled in the Vercel project (Analytics → Enable). Signed-in people are counted separately, as `users.last_seen_at` (the admin page).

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
