import type { NoteBlock } from "@/types/nexus";

/** Asia/Saigon has no daylight saving, so a fixed offset is exact. */
const SAIGON_OFFSET_MS = 7 * 3_600_000;
const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");

/** When an email arrived, for a row or a note: "15:48" today, "Hôm qua", "3 ngày trước" within a week, else "dd/MM". Asia/Saigon time. */
export function formatReceived(receivedAt: Date, now: Date): string {
  const local = new Date(receivedAt.getTime() + SAIGON_OFFSET_MS);
  const dayOf = (ms: number) => Math.floor((ms + SAIGON_OFFSET_MS) / DAY_MS);
  const ago = dayOf(now.getTime()) - dayOf(receivedAt.getTime());
  if (ago <= 0) return `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
  if (ago === 1) return "Hôm qua";
  if (ago < 7) return `${ago} ngày trước`;
  return `${pad(local.getUTCDate())}/${pad(local.getUTCMonth() + 1)}`;
}

/** The note an email becomes: title = subject; "Từ <sender> · <time>" and the extract as a quote. The same text on the server and in the app. */
export function emailToNote(email: { from: string; subject: string; snippet: string }, time: string): { title: string; blocks: NoteBlock[] } {
  return {
    title: email.subject,
    blocks: [
      { k: "p", text: `Từ ${email.from} · ${time}` },
      { k: "quote", text: email.snippet },
    ],
  };
}
