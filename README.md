# Nexus

A personal schedule web app in Vietnamese that combines day-to-day planning with a calm Relax corner and an animated Saigon skyline.

## Overview

Nexus brings tasks, plans, and notes into one workspace, plus a Relax page for music and Pomodoro focus sessions. It is currently a browser-only UI: data is stored in `localStorage`, there is no backend, and sign-in is not real yet.

## Core Features

- Today: reminders, timeline, and this week's habits
- Habits: today's round tick buttons (tick or count), a weekly table, and per-habit details with streaks and a month calendar; finishing one counts for the daily streak
- Learn (preview): one panel with tabs (Ôn tập, Bộ thẻ, Tài liệu, Tiến độ) and a subject filter; spaced repetition over flip cards and quizzes, saved in this browser with sample content (no AI card generation yet)
- Subjects (môn): one list shared by Kế hoạch and Học tập, managed in Cài đặt → Môn học (add, rename, recolor, archive, delete when unused)
- Lưu trữ: put tasks, notes, habits and decks away without deleting them; restore them, or delete them for good with a few seconds to undo
- Plan: task table you edit in place (course, status, priority, date and time, description), with filters, search, quick add, user-added courses, and a task dialog with subtasks and a progress bar
- Notes: categories, block-based notes, and two-way links with tasks
- Relax: animated city scene with adjustable motion, plus ambient sounds
- Pomodoro (50/10, 25/5, or custom) with a top bar chip and a full-screen big clock
- Daily streak: finish at least one task a day to keep a flame lit in the top bar (days start at 04:00, Asia/Saigon)
- Spotify: play your own playlists inside Nexus (Web Playback SDK)
- Sign-in with Google (allowlist of emails): a full-screen city scene with a glass card, and a camera zoom out of the city once you are in
- Light and dark themes, adjustable scene veil and blur, WCAG AA accessibility

## Technology Stack

| Layer             | Technologies                                                  |
| ----------------- | ------------------------------------------------------------- |
| Frontend          | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| UI                | shadcn/ui on Base UI, Zustand                                 |
| Backend           | Next.js Route Handlers (Spotify OAuth PKCE, Auth.js sign-in)  |
| Storage           | `localStorage` now; Postgres (Neon) + Drizzle ORM is ready      |
| Development tools | ESLint                                                        |

## Getting Started

### Prerequisites

- Node.js 20.9 or later, and npm
- Git
- Optional: a Spotify Premium account to play real music

### Run

```bash
npm install
npm run dev
```

Open **http://127.0.0.1:3100** (not `localhost`): Spotify only accepts loopback IP redirect URIs, and the Spotify session cookie belongs to that exact host. Other commands: `npm run lint`, `npm test`, `npm run build`, `npm start` (also port 3100).

### Sign-in with Google

Every page is behind a Google sign-in. `npm run dev` stays open until `AUTH_SECRET`, `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are set (then `/login` works for real); a production build without them lets nobody in. Who may sign in is the owner (`OWNER_EMAIL`), the guest list in the database (`npm run db:allow`) or everybody (`SIGNUP_MODE=open`). Setup: [docs/auth-setup.md](./docs/auth-setup.md).

### Database and many users (optional, in progress)

The screens still keep their data in `localStorage`. The server side for many people is already in place and tested: a Postgres schema where every personal table has `user_id`, row level security, a per-person data layer, and a shared base for the API routes (one error shape, validation, rate limits, error reports; see [docs/backend.md](./docs/backend.md)). New people start empty. It is switched on by `DATABASE_URL`; without it nothing changes. Setting up Neon, the limited `nexus_app` role (the app must not connect as the table owner) and the migrations: [docs/database.md](./docs/database.md).

### Gmail in Hộp thư (optional)

Hộp thư can bring in your 10 latest emails (sender, subject, a short extract: never the body) so you can save them as notes. Nexus only has permission to read. It needs the database above and the Google sign-in variables; without them Hộp thư shows a clearly labelled preview with sample emails. What you do once (the code cannot do it for you):

1. **Google Cloud Console** (the project of your sign-in OAuth client): enable the **Gmail API**; on the OAuth consent screen add the scope `https://www.googleapis.com/auth/gmail.readonly`, keep the app in **Testing**, and add **every tester's email** under *Test users*; on the OAuth client add the redirect URI of this flow (it is not the sign-in one): `http://127.0.0.1:3100/api/gmail/callback` and `https://<your-domain>/api/gmail/callback`.
2. **Environment** (`.env.local` and Vercel): `GMAIL_TOKEN_KEY` (32 random bytes, base64; generator in `.env.example`), `GMAIL_REDIRECT_URI` (the exact URI of that environment from step 1), and add the testers' emails to `ALLOWED_EMAILS`. Only names go in `.env.example`, never values.
3. **Tell the testers** before they connect: they will see Google's "app not verified" warning (Advanced, then continue), and while the app is in Testing mode Google expires the refresh token after about 7 days, so Hộp thư will show "Kết nối lại" and they connect again.

How it behaves, and the API: [docs/database.md](./docs/database.md).

### Spotify (optional)

Without configuration, the Spotify tab on Relax runs a preview (simulated, no audio). To play real music, see [docs/spotify.md](./docs/spotify.md).

## Contributing

Please read the [structure and conventions guide](./docs/structure.md).
