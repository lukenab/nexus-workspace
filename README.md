# Nexus

A personal schedule web app in Vietnamese that combines day-to-day planning with a calm Relax corner and an animated Saigon skyline.

## Overview

Nexus brings tasks, plans, and notes into one workspace, plus a Relax page for music and Pomodoro focus sessions. It is currently a browser-only UI: data is stored in `localStorage`, there is no backend, and sign-in is not real yet.

## Core Features

- Today: reminders, timeline, and daily habits
- Plan: task table you edit in place (course, status, priority, date and time, description), with filters, search, quick add, user-added courses, and a task dialog with subtasks and a progress bar
- Notes: categories, block-based notes, and two-way links with tasks
- Relax: animated city scene with adjustable motion, plus ambient sounds
- Pomodoro (50/10, 25/5, or custom) with a top bar chip and a full-screen big clock
- Daily streak: finish at least one task a day to keep a flame lit in the top bar (days start at 04:00, Asia/Saigon)
- Spotify: play your own playlists inside Nexus (Web Playback SDK)
- Light and dark themes, adjustable scene veil and blur, WCAG AA accessibility

## Technology Stack

| Layer             | Technologies                                                  |
| ----------------- | ------------------------------------------------------------- |
| Frontend          | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| UI                | shadcn/ui on Base UI, Zustand                                 |
| Backend           | Next.js Route Handlers (Spotify OAuth PKCE only)              |
| Storage           | `localStorage`                                                |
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

### Spotify (optional)

Without configuration, the Spotify tab on Relax runs a preview (simulated, no audio). To play real music, see [docs/spotify.md](./docs/spotify.md).

## Contributing

Please read the [structure and conventions guide](./docs/structure.md).
