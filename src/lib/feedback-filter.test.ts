import { describe, expect, it } from "vitest";
import type { FeedbackItem } from "@/db/repos/feedback";
import { NO_FILTER, filterFeedback, isFiltering, pagesOf, statusCounts } from "@/lib/feedback-filter";

const item = (over: Partial<FeedbackItem>): FeedbackItem => ({ id: "1", email: "a@example.com", name: null, message: "x", page: "", category: "", status: "new", createdAt: "2026-11-28T10:00:00.000Z", ...over });
const items = [
  item({ id: "1", message: "Nút lưu bị lỗi", page: "/plan", category: "bug", status: "doing", name: "Nhựt Huy Lê" }),
  item({ id: "2", message: "Thêm thói quen theo nhóm", page: "/habit", category: "idea" }),
  item({ id: "3", message: "Căn giữa tiêu đề", page: "/plan", category: "ui", status: "done", email: "b@example.com" }),
  item({ id: "4", message: "Chưa phân loại", page: "" }),
];
const ids = (list: FeedbackItem[]) => list.map((i) => i.id);

describe("filterFeedback", () => {
  it("shows everything when nothing is chosen", () => {
    expect(ids(filterFeedback(items, NO_FILTER))).toEqual(["1", "2", "3", "4"]);
    expect(isFiltering(NO_FILTER)).toBe(false);
  });
  it("filters by status, by category (including the ones not sorted yet) and by page", () => {
    expect(ids(filterFeedback(items, { ...NO_FILTER, status: "new" }))).toEqual(["2", "4"]);
    expect(ids(filterFeedback(items, { ...NO_FILTER, category: "" }))).toEqual(["4"]);
    expect(ids(filterFeedback(items, { ...NO_FILTER, category: "ui" }))).toEqual(["3"]);
    expect(ids(filterFeedback(items, { ...NO_FILTER, page: "/plan" }))).toEqual(["1", "3"]);
  });
  it("combines the parts: a message has to match all of them", () => {
    expect(ids(filterFeedback(items, { ...NO_FILTER, page: "/plan", status: "done" }))).toEqual(["3"]);
    expect(filterFeedback(items, { ...NO_FILTER, page: "/habit", status: "done" })).toEqual([]);
    expect(isFiltering({ ...NO_FILTER, page: "/plan" })).toBe(true);
  });
  it("searches the message, the name and the address, ignoring case and accents", () => {
    expect(ids(filterFeedback(items, { ...NO_FILTER, query: "NUT LUU" }))).toEqual(["1"]);
    expect(ids(filterFeedback(items, { ...NO_FILTER, query: "nhut huy" }))).toEqual(["1"]);
    expect(ids(filterFeedback(items, { ...NO_FILTER, query: "b@example" }))).toEqual(["3"]);
    expect(ids(filterFeedback(items, { ...NO_FILTER, query: "  " }))).toHaveLength(4);
    expect(isFiltering({ ...NO_FILTER, query: "x" })).toBe(true);
  });
});

describe("statusCounts", () => {
  it("counts each status, and the numbers follow the other parts of the filter", () => {
    expect(statusCounts(items, NO_FILTER)).toEqual({ all: 4, new: 2, doing: 1, done: 1 });
    expect(statusCounts(items, { ...NO_FILTER, page: "/plan" })).toEqual({ all: 2, new: 0, doing: 1, done: 1 });
    // the status in the filter itself does not change the counts of the tabs
    expect(statusCounts(items, { ...NO_FILTER, status: "done" })).toEqual({ all: 4, new: 2, doing: 1, done: 1 });
  });
});

describe("pagesOf", () => {
  it("lists the pages messages came from, the busiest first, without the empty one", () => {
    expect(pagesOf(items)).toEqual(["/plan", "/habit"]);
  });
});
