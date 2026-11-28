import { apiFetch } from "@/lib/api/client";
import type { AdminPerson, AdminStats } from "@/db/repos/admin";
import type { FeedbackItem } from "@/db/repos/feedback";

export type AdminOverview = { stats: AdminStats; people: AdminPerson[]; signupMode: "invite" | "open"; gmailOn: boolean; ownerEmail: string };

export const fetchAdminOverview = () => apiFetch<AdminOverview>("/api/admin/overview");
export const inviteGuest = (input: { email: string; gmailBeta?: boolean; spotify?: boolean; note?: string }) => apiFetch("/api/admin/guests", { method: "POST", body: input });
export const removeGuest = (email: string) => apiFetch("/api/admin/guests", { method: "DELETE", body: { email } });

export const fetchAdminFeedback = async () => (await apiFetch<{ items: FeedbackItem[] }>("/api/admin/feedback")).items;
export const removeFeedback = (id: string) => apiFetch("/api/admin/feedback", { method: "DELETE", body: { id } });

/** "28/11/2026 09:05", or "" when there is no time. */
export function dateTimeText(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
