import { GMAIL_COPY } from "@/config/gmail";
import { HABIT_COLORS } from "@/config/habits";

/** "Vừa xong", "5 phút trước", "2 giờ trước"; `at` is when the last sync finished (ms), 0 = never. */
export function lastSyncLabel(at: number, now: number): string {
  if (!at) return GMAIL_COPY.never;
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "Vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours} giờ trước` : `${Math.floor(hours / 24)} ngày trước`;
}

/**
 * Where "Mở trong Gmail" goes: the message in the connected account (the address picks the right account when several are
 * signed in; without it Gmail's first account is used). Opens in Gmail's own web app.
 */
export function gmailMessageUrl(messageId: string, googleEmail?: string | null): string {
  const account = googleEmail ? encodeURIComponent(googleEmail).replace("%40", "@") : "0";
  return `https://mail.google.com/mail/u/${account}/#all/${encodeURIComponent(messageId)}`;
}

/** First letter of the sender, for the round avatar. */
export const senderInitial = (from: string): string => from.trim().charAt(0).toUpperCase() || "?";

/** The avatar color of a sender: stable for an email (taken from its number), from the habit palette. */
export function senderColor(id: string): string {
  const n = parseInt(id.replace(/\D/g, ""), 10);
  return HABIT_COLORS[(Number.isFinite(n) ? n : 0) % HABIT_COLORS.length];
}
