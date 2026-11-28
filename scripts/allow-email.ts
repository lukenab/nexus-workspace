/**
 * The guest list (who may sign in while SIGNUP_MODE is "invite", and who may use the Gmail trial), (the admin page, /admin, does the same in the browser):
 *   npm run db:allow -- add friend@example.com [--gmail] [--owner] [--note "bạn cùng lớp"]
 *   npm run db:allow -- remove friend@example.com
 *   npm run db:allow -- list
 * Uses DATABASE_URL (the app role): the list is reachable only through the database functions of drizzle/0010.
 */
import { getDb } from "@/db/client";
import { allowEmail, listAllowedEmails, removeAllowedEmail } from "@/db/repos/allowed-emails";

async function main() {
  const [command, email, ...rest] = process.argv.slice(2);
  const db = getDb();
  if (command === "list") {
    for (const r of await listAllowedEmails(db)) console.log(`${r.email}\t${r.role}${r.gmailBeta ? "\tgmail" : ""}${r.note ? `\t${r.note}` : ""}`);
  } else if (command === "add" && email) {
    const noteAt = rest.indexOf("--note");
    await allowEmail(db, { email, role: rest.includes("--owner") ? "owner" : "member", gmailBeta: rest.includes("--gmail"), note: noteAt >= 0 ? rest[noteAt + 1] : "" });
    console.log(`Added ${email.toLowerCase()}.`);
  } else if (command === "remove" && email) {
    console.log((await removeAllowedEmail(db, email)) ? `Removed ${email.toLowerCase()}.` : `${email} was not on the list.`);
  } else {
    throw new Error('Usage: npm run db:allow -- add|remove|list [email] [--gmail] [--owner] [--note "text"]');
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
