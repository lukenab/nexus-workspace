import { auth } from "@/auth";
import { databaseConfigured, getDb } from "@/db/client";
import { lookupAllowedEmail } from "@/db/repos/allowed-emails";
import { isUuid } from "@/db/with-user";
import { isOwnerEmail } from "@/lib/auth/sign-in-policy";

/**
 * May the person who is asking use Spotify in Nexus? The owner of the project always may; anybody else only when the owner
 * switched Spotify on for their address on the guest list (the admin page). Spotify itself lets only the accounts added to the
 * app in its dashboard in while the app is in Development Mode, so this is the part Nexus decides, not the whole of it.
 *
 *  - "ok": yes (also in local development with no database: there are no accounts to tell apart);
 *  - "unauthorized": nobody is signed in;
 *  - "forbidden": signed in, not allowed (or the list could not be read: never "allowed" on a failure).
 */
export async function spotifyAccess(): Promise<"ok" | "unauthorized" | "forbidden"> {
  if (!databaseConfigured()) return "ok";
  const session = await auth();
  if (!isUuid(session?.user?.id)) return "unauthorized";
  const email = session?.user?.email ?? "";
  if (isOwnerEmail(email, process.env)) return "ok";
  try {
    return (await lookupAllowedEmail(getDb(), email))?.spotify ? "ok" : "forbidden";
  } catch {
    return "forbidden";
  }
}
