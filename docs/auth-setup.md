# Sign-in with Google

Nexus is behind a Google sign-in (Auth.js / next-auth v5, JWT session in a cookie). Who gets in is decided by `src/lib/auth/sign-in-policy.ts`: see "Who may sign in" at the end of this page.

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
| `OWNER_EMAIL` | your own Google address: the only one who may use the admin page and routes |

Vercel: add the same four variables under **Project → Settings → Environment Variables** for Production (and Preview if you use it), **before merging this feature**, then redeploy.

## 3. How it behaves

- `src/proxy.ts` guards every page and API route except `/api/auth/*`, Next internals and files with an extension. A visitor without a session goes to `/login` (API routes answer `401`); a signed-in visitor opening `/login` goes to `/`.
- A Google account whose email is not verified comes back to `/login?error=AccessDenied` and sees the "no access" message.
- Without the three `AUTH_*` variables: `npm run dev` stays open (the app works as before, `/login` is only a preview and its button reports an error), but a production build sends everybody to `/login`, so nobody gets in until the variables are set.
- **`npm run start` on your own machine** (a production server) refuses `localhost` as a host unless you say it may: Auth.js answers `UntrustedHost` and `/login` shows "Không đăng nhập được". Put `AUTH_TRUST_HOST=true` in `.env.local` (not needed for `npm run dev`, and Vercel sets it up itself). Google must also list `http://localhost:3100/api/auth/callback/google` as an authorised redirect URI.
- The sign-in endpoints live under `/api/auth` (Auth.js). Spotify has its own cookie session and is unaffected.
- "Đăng xuất" (avatar menu and Cài đặt → Tài khoản) calls the server action `signOutAction` (`src/lib/auth/sign-out.ts`), which clears the Auth.js session cookie and goes to `/login`. It only ends the Nexus session: Google stays signed in in the browser, and the data saved in this browser (`localStorage`) is not erased. `/login` still greets the last person who signed in, until someone else does.

## Who may sign in

Anybody whose Google address is **verified**. There is no invitation and no list to be on: a new person signs up by signing in (`src/lib/auth/sign-in-policy.ts`). Earlier versions had `SIGNUP_MODE` (invite or open) and `ALLOWED_EMAILS`; both are gone, so if they are still set on Vercel they are ignored and can be deleted.

What the owner still decides per person is on the owner's **Người dùng** page (`/admin`): open the **⋯** button of a person to switch the **Gmail** trial and **Spotify** on or off. Those switches are rows of the `allowed_emails` table (`drizzle/0010`, `0028`), which the app role reaches only through database functions, and the route that changes them is owner only (`requireOwner()`).

## Opening sign-in to everybody (publish the Google app)

Anybody with a Google account can sign in, but only if the OAuth consent screen is **In production**; in **Testing** Google lets in only the (at most 100) test users you added by hand.

1. Google Cloud Console → Google Auth Platform → **Branding**: app name and support email, **Application home page** `https://www.<your domain>/login`, **Privacy policy** `https://www.<your domain>/privacy`, **Terms of service** `https://www.<your domain>/terms` (the two pages are public, see `src/app/(legal)`; set `CONTACT_EMAIL` so they show a real address), and the domain under **Authorized domains**. Do **not** upload a logo: with one, publishing requires Google's verification.
2. **Data Access**: only `openid`, `email` and `profile` (no verification needed). Remove `gmail.readonly` before publishing; Gmail goes in a separate Google project later.
3. **Audience** → **Publish app**. Then try a second Google account in a private window.
