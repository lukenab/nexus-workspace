import type { FeedbackCategory, FeedbackStatus } from "@/config/feedback";
import type { FeedbackItem } from "@/db/repos/feedback";

/** `"all"` leaves a group alone. */
export type FeedbackFilter = { status: FeedbackStatus | "all"; category: FeedbackCategory | "all"; page: string | "all"; query: string };

export const NO_FILTER: FeedbackFilter = { status: "all", category: "all", page: "all", query: "" };

export const isFiltering = (f: FeedbackFilter) => f.status !== "all" || f.category !== "all" || f.page !== "all" || f.query.trim() !== "";

/** What the page of a message is called in the filter: the path, or "(không rõ)" for a message sent without one. */
export const pageOf = (item: Pick<FeedbackItem, "page">) => item.page || "";

/** The pages people sent messages from, most messages first, for the page filter. */
export function pagesOf(items: Pick<FeedbackItem, "page">[]): string[] {
  const count = new Map<string, number>();
  for (const item of items) if (pageOf(item)) count.set(pageOf(item), (count.get(pageOf(item)) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([page]) => page);
}

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/** The messages that match every part of the filter (the text part looks in the message, the name and the address, ignoring case and accents). */
export function filterFeedback<T extends FeedbackItem>(items: T[], f: FeedbackFilter): T[] {
  const q = plain(f.query.trim());
  return items.filter(
    (i) =>
      (f.status === "all" || i.status === f.status) &&
      (f.category === "all" || i.category === f.category) &&
      (f.page === "all" || pageOf(i) === f.page) &&
      (q === "" || plain(`${i.message} ${i.name ?? ""} ${i.email}`).includes(q)),
  );
}

/** How many messages are in each status among the ones that match the rest of the filter (so the numbers on the tabs follow the other choices). */
export function statusCounts(items: FeedbackItem[], f: FeedbackFilter): Record<FeedbackStatus | "all", number> {
  const rest = filterFeedback(items, { ...f, status: "all" });
  const counts: Record<FeedbackStatus | "all", number> = { all: rest.length, new: 0, doing: 0, done: 0 };
  for (const i of rest) counts[i.status]++;
  return counts;
}
