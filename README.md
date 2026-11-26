<div align="center">

  <img src="docs/images/banner.png" alt="Nexus" width="100%" />

  <h3><i>"Plan, learn and unwind. Saigon lights on your mind."</i></h3>

  <img src="https://img.shields.io/badge/NEXT.JS_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/REACT_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/TYPESCRIPT-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/TAILWIND_CSS-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/POSTGRES-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="Postgres" />
  <img src="https://img.shields.io/badge/ZUSTAND-433E38?style=for-the-badge" alt="Zustand" />
  <br />
  <a href="https://www.nexusworkspace.id.vn"><img src="https://img.shields.io/badge/LIVE-nexusworkspace.id.vn-FF6F61?style=for-the-badge&logo=vercel&logoColor=white" alt="Live at nexusworkspace.id.vn" /></a>
  <img src="https://img.shields.io/badge/UI-VIETNAMESE-1F6F78?style=for-the-badge" alt="Vietnamese UI" />
  <img src="https://img.shields.io/badge/THEMES-LIGHT_%2B_DARK-14201F?style=for-the-badge" alt="Light and dark themes" />
  <img src="https://img.shields.io/badge/A11Y-WCAG_AA-3F8A6A?style=for-the-badge" alt="WCAG AA" />

  <br /><br />

  <blockquote>
    📅 <b>Nexus</b> is a calm personal planner in Vietnamese: tasks, habits, notes and spaced-repetition
    study in one place, with an animated Saigon skyline and a Pomodoro corner to keep you focused.
  </blockquote>

  🌐 <a href="https://www.nexusworkspace.id.vn">Live Demo</a> · 🧩 <a href="#-architecture">Architecture</a> · 🚀 <a href="#-quick-start">Quick start</a> · 🐛 <a href="../../issues">Report a bug</a>

</div>

<!--
  TODO (needs real captures, not generated):
  1. docs/images/demo.gif        a 10-15 s clip: add a task, flip a deck, archive and undo
  2. docs/images/today.png, plan.png, learn.png, relax.png   (light + dark if possible)
  Then uncomment the "Screenshots" section below.
-->

## ✨ Features

| | |
|---|---|
| 📆 **Today**<br/>Reminders, a timeline and this week's habits | 🗂️ **Plan**<br/>A task table you edit in place, with subtasks and progress |
| 🔁 **Habits**<br/>Daily ticks, weekly table, streaks and a month calendar | 📝 **Notes**<br/>Block-based notes, categories and two-way links with tasks |
| 🧠 **Learn**<br/>Flip cards and quizzes with spaced repetition, per subject | 📥 **Inbox**<br/>Save your latest Gmail messages as notes (read-only access) |
| 🌆 **Relax**<br/>Animated Saigon skyline, ambient sounds and Spotify | ⏱️ **Pomodoro**<br/>50/10, 25/5 or custom, with a full-screen big clock |
| 🔥 **Daily streak**<br/>Finish one task a day to keep the flame lit | 🗃️ **Archive**<br/>Put things away, restore them, or delete with undo |

<!--
## 🖼️ Screenshots

<table>
  <tr>
    <td><img src="docs/images/today.png" alt="Today" /></td>
    <td><img src="docs/images/plan.png" alt="Plan" /></td>
  </tr>
  <tr>
    <td><img src="docs/images/learn.png" alt="Learn" /></td>
    <td><img src="docs/images/relax.png" alt="Relax" /></td>
  </tr>
</table>
-->

## 🧩 Architecture

Browser → Next.js Route Handlers → Neon Postgres (Drizzle, row level security), with Google sign-in, Spotify and Gmail on the side.

```
src/
├── app/                      # Next.js App Router
│   ├── (app)/                # pages: today, plan, habit, note, learn, relax, archive, settings
│   ├── (legal)/              # public privacy policy and terms
│   ├── api/                  # Route Handlers: auth, subjects, gmail, spotify, cron, health
│   └── login/                # Google sign-in screen over the city scene
├── components/
│   ├── shell/                # app frame: sidebar, top bar, avatar menu, toasts
│   ├── plan-table/           # task table edited in place, task dialog, subtasks
│   ├── habits/               # daily ticks, weekly table, month calendar
│   ├── notes/                # block-based notes, categories, links to tasks
│   ├── learn/                # decks, spaced-repetition review, documents, progress
│   ├── relax/                # Pomodoro, big clock, music picker
│   ├── archive/              # archive page: restore, delete with undo
│   ├── scene/                # animated Saigon skyline (day and night)
│   └── ui/                   # shadcn on Base UI, restyled
├── db/                       # Drizzle schema, row level security, per-person repos
├── lib/                      # pure rules (streak, habits, spaced repetition), all tested
├── stores/                   # Zustand stores (plan, habits, notes, learn, streak, ...)
├── styles/                   # design tokens and per-feature CSS
├── auth.ts                   # Auth.js: Google sign-in and sign-in policy
└── proxy.ts                  # guards every route (Next 16 name for middleware)
drizzle/                      # SQL migrations
docs/                         # setup guides and the design handoff
```

> Screens still save to `localStorage`; the multi-user backend is built and tested, and is being connected screen by screen. More detail: [docs/structure.md](./docs/structure.md)

## 🚀 Quick start

```bash
git clone https://github.com/lukenab/nexus-workspace.git
cd nexus-workspace
npm install
cp .env.example .env.local
npm run dev
```

Open **http://127.0.0.1:3100** (use the IP, not `localhost`: Spotify only accepts loopback IP redirects). Requires Node.js 20.9+.

| I want to… | Read |
|---|---|
| Sign in with Google | [docs/auth-setup.md](./docs/auth-setup.md) |
| Use Postgres and many users | [docs/database.md](./docs/database.md) · [docs/backend.md](./docs/backend.md) |
| Bring in Gmail | [docs/gmail-setup.md](./docs/gmail-setup.md) |
| Play real music | [docs/spotify.md](./docs/spotify.md) |

Other commands: `npm test` · `npm run lint` · `npm run build`

## 👥 Contributors

Thanks to everyone who has contributed to Nexus!

<a href="https://github.com/lukenab" title="Luke">
  <img src="https://github.com/lukenab.png?size=120" width="60" height="60" alt="Luke" />
</a>

Want to see your avatar here? Read the [structure and conventions guide](./docs/structure.md) and open a PR.

---

<div align="center">

  Built with 💚 by <a href="https://github.com/lukenab">Luke</a>

  <b>Nexus</b>: plan, learn and unwind.

  <a href="https://www.nexusworkspace.id.vn"><img src="https://img.shields.io/badge/VISIT-nexusworkspace.id.vn-FF6F61?style=for-the-badge&logo=vercel&logoColor=white" alt="Visit nexusworkspace.id.vn" /></a>
  <img src="https://img.shields.io/github/stars/lukenab/nexus-workspace?style=for-the-badge&logo=github&label=STARS&color=1F6F78" alt="Stars" />

</div>
