# Gmail in Hộp thư (optional)

Hộp thư can bring in your 10 latest emails (sender, subject, a short extract: never the body) so you can save them as notes. Nexus only has permission to read. It needs the database from [database.md](./database.md) and the Google sign-in variables from [auth-setup.md](./auth-setup.md); without them Hộp thư shows a clearly labelled preview with sample emails.

## What you do once (the code cannot do it for you)

1. **Google Cloud Console** (the project of your sign-in OAuth client): enable the **Gmail API**; on the OAuth consent screen add the scope `https://www.googleapis.com/auth/gmail.readonly`, keep the app in **Testing**, and add **every tester's email** under *Test users*; on the OAuth client add the redirect URI of this flow (it is not the sign-in one): `http://127.0.0.1:3100/api/gmail/callback` and `https://<your-domain>/api/gmail/callback`.
2. **Environment** (`.env.local` and Vercel): `GMAIL_TOKEN_KEY` (32 random bytes, base64; generator in `.env.example`), `GMAIL_REDIRECT_URI` (the exact URI of that environment from step 1), and switch **Gmail** on for each tester on the admin page (⋯ on their row). Only names go in `.env.example`, never values.
3. **Tell the testers** before they connect: they will see Google's "app not verified" warning (Advanced, then continue), and while the app is in Testing mode Google expires the refresh token after about 7 days, so Hộp thư will show "Kết nối lại" and they connect again.

How it behaves, and the API: [database.md](./database.md).
