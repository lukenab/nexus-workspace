# Structure and conventions

## Project layout

```
src/
  auth.ts             # Auth.js config: Google provider, JWT session, email allowlist
  proxy.ts            # guards every route (Next 16 name for middleware)
  app/
    (app)/            # pages inside the app frame: today, plan, relax, settings, note, habit, learn, gym, archive
    api/spotify/      # Route Handlers for the Spotify OAuth PKCE flow
    api/auth/         # Auth.js (Google sign-in) route handler
    login/            # /login: the sign-in screen
    layout.tsx        # font, no-flash boot script, AppStateSync
    globals.css       # Tailwind + tokens + variants (dark, collapsed, scenic, compact)
  assets/scene/       # city-scene.svg (rendered inline by a Server Component)
  components/
    shell/            # AppShell, Sidebar, Topbar, AvatarMenu, ThemeToggle, Toaster, ScenicOverlay, PomodoroChip
    scene/            # CityScene (server) + SceneLayer (motion level, pauses when the tab is hidden)
    plan/             # Today: reminders, timeline, habits panel
    habits/           # Thói quen: today section, week table, details, edit panel, month calendar, habit ring
    plan-table/       # Plan: task table, in-place editors (field-select, date-cell, note-cell), quote, task detail dialog
    notes/            # Notes: categories, list, new note dialog, editor
    relax/            # motion, music, Pomodoro, big clock (focus-view), music picker
    login/            # LoginScreen (state, parallax), LoginCard, GoogleButton, LogoDraw
    settings/ pages/ providers/
    ui/               # button, slider, switch, tabs, dropdown-menu, dialog (restyled shadcn on Base UI)
  config/             # navigation, icons, options, motion levels, Pomodoro, music
  data/               # sample data
  hooks/ lib/ stores/ types/
  styles/             # tokens.css, city-scene.css, login.css, arrive.css
docs/
  spotify.md          # Spotify setup, deployment, troubleshooting
  auth-setup.md       # Google sign-in setup (OAuth client, env variables, Vercel)
  nexus-handoff/      # design handoff (SPEC, reference, tokens, scene)
```

The design source of truth is [`docs/nexus-handoff/SPEC.md`](./nexus-handoff/SPEC.md).

## Technical notes

- **UI state through data attributes.** `<html data-theme data-sidebar data-spotify>` and `[data-shell] data-page / data-scenic / data-edge`, read by Tailwind custom variants (`dark:`, `collapsed:`, `scenic:`, `scenic-hidden:`, `compact:`). Components do not use inline `style` for UI state, only for data such as cover images and progress widths.
- **No theme flash.** `src/lib/boot-script.ts` runs in `<head>` before the first paint and reads `localStorage` (`nexus-settings`, `nexus-ui`). Zustand stores use `skipHydration` and are restored after hydration by `AppStateSync`.
- **Real dates.** `<LiveDate>` fills in the viewer's time with an inline script on a hard load, then refreshes every minute.
- **Storage.** Settings, sidebar state, plan tasks, the quote, notes, categories, the Pomodoro, and music preferences live in `localStorage`. The tasks on the Today page are still in-memory sample data.
- **Plan table edits in place.** Only the task title and the empty space of a row open the detail dialog; the other cells edit themselves and save at once. `FieldSelect` (course, status, priority) and `DateCell` (calendar popover, date and time may be empty) are also used by the dialog, so both places behave the same. `NoteCell` (the "Mô tả" column) is a one-line button that opens a floating panel over the cell: wider than the column, solid menu background, a borderless textarea that grows to about 9 lines then scrolls, so long text never makes the row taller (Enter saves, Shift+Enter adds a line, Esc cancels, clicking outside saves). Status changes go through `setStatus` in the plan store (the tick box is `status === "done"`). While an editor is open the plan store keeps the row order (`frozen`) and releases it shortly after it closes, so a row never moves under the pointer. Courses added with "+ Môn mới…" live in `customCourses` (persisted, store version 2) and take their color from `COURSE_PALETTE`.
- **Plan table columns and subtasks.** Column widths are one CSS variable (`--plan-cols`) on the table, built by `lib/plan-columns.ts` (pure, tested) from the defaults in `PLAN_COLUMNS` and the widths the user dragged (`planCols` in the UI store, persisted). `ColumnResizer` is a keyboard-accessible splitter on each header (drag, ←/→, Shift for big steps, double-click or Home to reset); a drag only changes the variable and saves on release. The last column ("Mô tả") takes the spare room and the table scrolls sideways when the columns are wider than the panel. A task with subtasks has a chevron that expands its subtasks as rows under it (tick them there, edit them in the dialog).
- **Sign-in.** `src/auth.ts` (Auth.js v5, Google, JWT session, no database) lets in only the emails in `ALLOWED_EMAILS` and requires a verified email. `src/proxy.ts` (called `middleware.ts` before Next 16) applies `gateDecision` from `lib/auth-gate.ts` (pure, tested): signed-out visitors go to `/login` (API routes get 401), signed-in ones skip `/login`; with no `AUTH_*` variables dev stays open and production stays closed. The route handler rebuilds the request from the `Host` header in dev, because Next rewrites `127.0.0.1` to `localhost` in a NextRequest and the Google callback would otherwise land on a host that does not hold the sign-in cookies.
- **Login screen and arrival.** `/login` shows the real `CityScene` (blurs into focus, skyline layers rise, city lights come on at night) under a glass card; the mouse moves the scene and the card (`useParallax`: one rAF loop that sleeps when settled, writes `style` directly, only for `pointer: fine` and without reduced motion) and lights the card edge. Clicking sets `sessionStorage[nx-arrive]` and leaves for Google; back in the app, the boot script marks `<html data-arrive>` before the first paint (veil, zoomed scene, hidden sidebar), `ArriveEffect` consumes the flag once and switches it to `play` (`styles/arrive.css`), then removes it. Reload and new tabs never replay it. Durations are in `lib/motion.ts` and reach CSS as variables on `<html>`. After sign-in the name, email and picture are kept in `localStorage[nx-last-user]` so `/login` can say "welcome back".
- **Habits.** `types/habits.ts` (a habit and its `log` of 'YYYY-MM-DD' → value), `lib/habits.ts` (pure and tested: `isDone`, `applies`, `currentStreak`, `bestStreak`, `rate30`, week and month helpers) and `stores/habits-store.ts` (persisted as `nexus-habits` through `lib/habits-repo.ts`, the one place to swap for an API later). Days are the streak's days (Asia/Saigon, new day at 04:00): `habitDayKey` is `dayKey` from `lib/streak.ts`. Finishing a habit today records `habit:<id>` in the shared streak (the same call as ticking a task) and un-finishing it removes the entry; other days never touch the streak. Colors are data: a habit's color reaches the classes as `--hc` on its card, row or panel. A card or row selects its habit from anywhere on it: the name button's `::after` covers the whole card or row (the ring, the day cells and the steppers sit above it with `z-[1]`), so the hover tint and the click area are the whole thing, not just the text. The page is a wrapping flex row: Hôm nay takes the full first row (`basis-full`, its cards share the width), and below it Bảng tuần (`flex-[1.7_1_620px]`) and Chi tiết (`flex-[1_1_340px]`) sit side by side from about 1250px of window width (the sidebar takes 273px), stacking below that. In the week table the day columns share the free width with the name, which has the largest share (at least 180px, and a long name wraps to two lines); the table scrolls inside its panel below 570px. Chi tiết is a wrapping body: the three number tiles take a full row, then the flat month calendar (at most 640px) and, while editing, the form side by side when there is room. The first run gets four demo habits with ten days of history (`SEED_DEMO`, off with `NEXT_PUBLIC_HABITS_SEED=off`); once something is saved, the saved list wins, so deleting them all stays deleted. "+ Thói quen mới" in the top bar adds a habit, selects it and opens its edit panel; "Thói quen tuần này" on Hôm nay reads the same store.
- **Opening a task is discoverable.** Wherever a click opens the task dialog (the title cell of the plan table, a reminder, a timeline card) the target shows a pointer cursor, an underlined title and a small expand icon on hover or focus (`OpenHint`), plus a "Bấm để mở chi tiết" tooltip (`openTitle`).
- **Task dialog.** `plan-table/task-dialog.tsx` composes `TaskHeader` (title, star, ⋯ menu, close), `TaskProperties` (Môn, Trạng thái, Ưu tiên, Ngày giờ in one row), the description ("Mô tả việc", the `note` field, borderless), `TaskSubtasks` (count and a + button, an empty state, a progress bar, editable rows; + opens an add row where Enter adds and Esc closes only that row) and linked notes. Everything saves as you type, so there is no footer; Ctrl/Cmd+Enter toggles done. Delete, duplicate and copy-link are in the ⋯ menu. Delete is undoable: `removeTask` returns what it removed and the toast offers "Hoàn tác" (`restoreTask`); pure helpers (progress, clone, remove/reinsert) are in `lib/plan-task.ts` with tests. `useUrlParam` has `swap`, which changes the open task without adding history (used after "Nhân bản việc").
- **Hôm nay is a view of the plan.** Reminders and the timeline read the plan store (`lib/today.ts`: overdue = open tasks dated before today, today = dated today, soon = the next 7 days), so ticking, starring or editing a task there is the same as in Kế hoạch and counts for the streak. A task opens in the shared dialog on the same page (`/today?task=<id>`). Tasks are only created in Kế hoạch; the top bar has no "add task" button. The star is a flag on the task (`PlanTask.star`).
- **Streak.** `src/lib/streak.ts` holds the rules as pure functions (no clock, no storage) with unit tests in `streak.test.ts`; `stores/streak-store.ts` persists them (`nexus-streak`) and shows the toasts. A day counts when a task becomes Xong (`setStatus` in the plan store calls the streak store); the day starts at 04:00 Asia/Saigon (`dayKey`) and a counted day is never taken back. A missed day with restores left (3 per calendar month, never shown in the UI) leaves the streak `pending` and opens the break dialog; it expires at the next 04:00, and without enough restores the streak resets at once. `StreakDriver` runs the rollover on open and every minute.
- **Open state in the URL.** `/plan?task=<id>` opens the task dialog and `/note?note=<id>` opens a note; the Back button closes them. Task and note links are stored in `PlanTask.links` only.
- **Pomodoro.** Two phases, focus and break (50/10, 25/5, or custom). A finished phase always switches to the other and keeps running. Time is computed from the end timestamp (`endAt`), never counted down tick by tick. State is saved as `nexus-pomodoro` (version 2, with `migrate` from the old shape). One `PomodoroDriver` on the shared 1 s ticker advances phases, shows the toast, plays the chime, pauses and resumes music, and sets the tab title.
- **Big clock** (`components/relax/focus-view.tsx`). It opens 10 seconds after Bắt đầu or Tiếp tục, or at once when you enter Relax or click the empty background while the Pomodoro has started. It reuses `data-scenic` to hide the sidebar and main content, and the scene keeps moving. Keys: Space pauses and resumes, F toggles full screen, Esc leaves (it does not reopen until the next start or resume). Scenic mode is entered by clicking the background before the Pomodoro has started.
- **Music.** `src/lib/music/` defines the `MusicPlayer` interface. `MockPlayer` (preview) and `SpotifyPlayer` both implement it. See [spotify.md](./spotify.md).

## Conventions

- **Commits.** Conventional Commits in English (`feat(relax): ...`, `fix: ...`, `docs: ...`), one logical step per commit.
- **Before committing.** Run `npx tsc --noEmit`, `npm run lint`, and `npm run build`, and check the change in both light and dark themes.
- **Accessibility.** Real `<button>` elements, touch targets of at least 44px, `aria-label` on icon-only buttons, visible focus, text contrast of at least 4.5:1, `role="switch"` for switches, and correct ARIA for tabs and dialogs.
- **Secrets.** Never send secrets or tokens to the client, and never commit `.env` or `.env.local`. Only `.env.example` is committed.
- **Branches.** Push and merge only after the maintainer approves.
