# Spotify

Nexus can play your own Spotify playlists in the browser. It appears as a Spotify Connect device named **Nexus**, built on the Web Playback SDK. Without configuration the app falls back to a preview player (simulated, no audio).

## Requirements

- A **Spotify Premium** account. The Web Playback SDK needs Premium, and apps in Development Mode need a Premium owner.
- A Spotify app in Development Mode allows up to 5 users, which is enough for personal use.
- Spotify does not accept `localhost` as a redirect URI. Use `http://127.0.0.1:3100` for local development and HTTPS for a real domain.

## Set up the Spotify app

1. Sign in at the [Spotify for Developers dashboard](https://developer.spotify.com/dashboard) and choose **Create app**.
2. Fill in:
   - **App name**: `Nexus`
   - **Redirect URIs**: `http://127.0.0.1:3100/api/spotify/callback` (press **Add**)
   - **APIs/SDKs**: tick **Web API** and **Web Playback SDK**
3. Open **Settings → User Management** and add the name and email of every Spotify account that will sign in to Nexus, including your own.
4. Copy the **Client ID** from **Settings → Basic Information**. Nexus uses PKCE, so the Client Secret is not needed and must not be added to the project.

The redirect URI must match character by character: `http`, `127.0.0.1`, port `3100`, no trailing slash.

## Environment variables

Copy `.env.example` to `.env.local` (never commit it) and fill in:

| Variable                | Value                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SPOTIFY_CLIENT_ID`     | The Client ID from the dashboard                                                                                |
| `SPOTIFY_REDIRECT_URI`  | Optional locally. Defaults to `http://127.0.0.1:3100/api/spotify/callback`; required on a deployed server       |
| `SPOTIFY_COOKIE_SECRET` | Random string of at least 32 characters that encrypts the session cookie. It is not issued by Spotify           |

Generate a secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Restart `npm run dev` after editing the file. Environment variables are read at startup and at build time, so changing them on a deployed site needs a rebuild.

## How it works

- `GET /api/spotify/login` creates a PKCE verifier and state, stores them in an encrypted cookie, and redirects to Spotify.
- `GET /api/spotify/callback` checks the state, exchanges the code for tokens, and stores **only the refresh token** in an encrypted cookie: `httpOnly`, `SameSite=Lax`, AES-GCM, scoped to the path `/api/spotify` (plus `Secure` over HTTPS).
- `GET /api/spotify/token` uses the refresh token to issue a short-lived access token for the SDK. It returns `204` when not connected, `403` when the person is not allowed to use Spotify (see below).
- `GET /api/spotify/access` answers `{ allowed }` for the signed-in person, so the page can say so before offering to connect.
- `POST /api/spotify/logout` clears the cookies. It is POST-only so a link or image cannot sign the user out.
- The SDK (`sdk.scdn.co/spotify-player.js`) is loaded only after a session exists. Nexus does not take over playback from another device until you press Play or pick something.
- `<html data-spotify="on|preview">` tells the client whether the server is configured. It is only a flag and carries no secret.
- Scopes: `streaming`, `user-read-email`, `user-read-private`, `user-read-playback-state`, `user-modify-playback-state`, `playlist-read-private`.

## Who may use Spotify

A Spotify app in Development Mode accepts only the Spotify accounts added under **User Management** (5 at most), so Nexus lets the owner decide who is offered Spotify at all:

- The owner of the project (`OWNER_EMAIL`) always may.
- Anybody else only when the owner switched **Spotify** on for their address: on the owner's **Người dùng** page (`/admin`), open the **⋯** button of the person and use the **Spotify** switch (or the **Cho dùng Spotify** switch when inviting). It is a flag on the guest list (`allowed_emails.spotify`, migration 0028), kept next to the Gmail trial.
- For the others, Relax shows "Chủ Nexus chưa mở Spotify cho tài khoản này", `/api/spotify/login` sends them back with a message, and `/api/spotify/token` answers 403, so nobody can play by calling the route by hand. Without a database (local development) there are no accounts to tell apart, so it stays open.
- This is only Nexus's side. The person's **Spotify** account must also be added in the Spotify dashboard (User Management), and that address can differ from the Google one used for Nexus. Nexus cannot do that step for you.

## Choosing music

The **Chọn nhạc** button opens a large dialog (`src/components/relax/music-picker.tsx`): playlists on the left, tracks on the right, with accent-insensitive search, "load more" every 50 tracks, and arrow-key navigation. Picking a track, or **Phát tất cả**, plays it and closes the dialog.

Spotify only lets an app read the tracks of playlists you own or collaborate on (`GET /playlists/{id}/items`). Other playlists show an explanation, but you can still play the whole playlist.

## Music and Pomodoro

This behavior is always on, with no switch:

- When a break starts, the music pauses first, then the chime plays.
- When the break ends, the chime plays, and the music resumes after it finishes. It resumes only if the Pomodoro paused it. If you pause the music yourself during a break, it stays paused.
- Nexus can only control music playing on the **Nexus** device, not on your phone or another Spotify app.
- The chime is switched on or off in **Cài đặt → Nhắc việc → Âm báo**.

## Deploying to a real domain

1. In the dashboard, add the HTTPS redirect URI next to the local one, for example `https://nexusworkspace.id.vn/api/spotify/callback`. It must match exactly: `https`, no `www`, no trailing slash.
2. On the hosting provider, set the environment variables (not in a committed file):
   - `SPOTIFY_CLIENT_ID`: the same Client ID
   - `SPOTIFY_REDIRECT_URI`: the HTTPS redirect URI above (required, or the login falls back to the local default and fails)
   - `SPOTIFY_COOKIE_SECRET`: a **new** random secret for production
3. Build and deploy again so the flag is recomputed.
4. If the app sits behind a reverse proxy, forward `X-Forwarded-Proto: https` so cookies get the `Secure` flag (Vercel and Cloudflare do this already; with Nginx add `proxy_set_header X-Forwarded-Proto $scheme;`).
5. Redirect `www` to the bare domain at the hosting level. `localStorage` is separate per host.

Changing the cookie secret invalidates existing sessions, and users must connect again.

## Troubleshooting

| Symptom                                                  | Cause and fix                                                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `redirect_uri: Not matching configuration`               | The redirect URI is missing from the dashboard (or **Save** was not pressed). Add it exactly as shown above |
| `INVALID_CLIENT: Invalid redirect URI`                   | Same cause: the URI does not match one registered on the app                                               |
| `INVALID_CLIENT: Invalid client`                         | The Client ID was copied wrong                                                                             |
| "Không kết nối được Spotify" after signing in            | The account is not in **User Management**, or the app was opened on `localhost` instead of `127.0.0.1`      |
| "Cần Spotify Premium để phát trong Nexus"                | The signed-in account does not have Premium                                                                |
| The tab still says "Bản xem trước"                       | The server was not restarted after editing the env file, or a variable name is misspelled                  |
| "Trình duyệt này chưa phát được Spotify"                 | The browser blocks DRM content; use a regular Chrome, Edge, or Firefox                                     |
