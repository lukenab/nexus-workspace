# Sign-in with Google

Nexus is behind a Google sign-in (Auth.js / next-auth v5, JWT session in a cookie, no database). Only the Google addresses listed in `ALLOWED_EMAILS` get in.

## 1. Create the OAuth client (once, by hand)

1. Open [Google Cloud Console](https://console.cloud.google.com/) and pick or create a project.
2. **APIs & Services → OAuth consent screen**: user type *External*, fill in the app name (Nexus) and your email. While the app is in *Testing*, add your own address under *Test users*.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, type **Web application**.
4. **Authorized redirect URIs** (the second box on that page; the first one, *Authorized JavaScript origins*, is not needed and rejects anything with a path). One per line, exactly:
   - `http://localhost:3100/api/auth/callback/google`
   - `http://127.0.0.1:3100/api/auth/callback/google` (the dev server is opened on 127.0.0.1 because of Spotify)
   - `https://<your-domain>/api/auth/callback/google` (production)
5. Copy the **Client ID** and **Client secret**.

## 2. Fill the environment

Local: copy the names from `.env.example` into `.env.local` or `.env` (both are git-ignored; never commit them).

| Variable | Value |
| --- | --- |
| `AUTH_SECRET` | random string: `npx auth secret` or `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `AUTH_GOOGLE_ID` | Client ID from step 1 |
| `AUTH_GOOGLE_SECRET` | Client secret from step 1 |
| `ALLOWED_EMAILS` | comma separated, e.g. `me@gmail.com,friend@gmail.com` (empty = nobody can sign in) |

Vercel: add the same four variables under **Project → Settings → Environment Variables** for Production (and Preview if you use it), **before merging this feature**, then redeploy.

## 3. How it behaves

- `src/proxy.ts` guards every page and API route except `/api/auth/*`, Next internals and files with an extension. A visitor without a session goes to `/login` (API routes answer `401`); a signed-in visitor opening `/login` goes to `/`.
- A Google account that is not on the list, or whose email is not verified, comes back to `/login?error=AccessDenied` and sees the "no access" message.
- Without the three `AUTH_*` variables: `npm run dev` stays open (the app works as before, `/login` is only a preview and its button reports an error), but a production build sends everybody to `/login`, so nobody gets in until the variables are set.
- The sign-in endpoints live under `/api/auth` (Auth.js). Spotify has its own cookie session and is unaffected.
- "Đăng xuất" (avatar menu and Cài đặt → Tài khoản) calls the server action `signOutAction` (`src/lib/auth/sign-out.ts`), which clears the Auth.js session cookie and goes to `/login`. It only ends the Nexus session: Google stays signed in in the browser, and the data saved in this browser (`localStorage`) is not erased. `/login` still greets the last person who signed in, until someone else does.
