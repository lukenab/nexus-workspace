import { describe, expect, it } from "vitest";
import { OPTION_COLORS, OPTIONS_MAX, OPTION_NAME_MAX } from "@/config/plan-options";
import { checkOptionName, nextOptionColor, prioOf, prioOptions, sameOptions, statusOf, statusOptions } from "@/lib/plan-options";
import { contrast, pillColors } from "@/lib/subjects";
import type { PrioOption, StatusOption } from "@/types/plan-options";

const status = (id: string, name: string, group: StatusOption["group"], color: StatusOption["color"] = "blue"): StatusOption => ({ id, name, group, color });
const prio = (id: string, name: string, color: PrioOption["color"] = "red"): PrioOption => ({ id, name, color });

describe("the list of statuses and priorities", () => {
  it("has the three built-in statuses and puts each one the person made right after its group's built-in one", () => {
    const list = statusOptions([status("a", "Đang review", "doing"), status("b", "Đã duyệt", "done"), status("c", "Chờ phản hồi", "todo"), status("d", "Đang test", "doing")]);
    expect(list.map((o) => o.name)).toEqual(["Chưa bắt đầu", "Chờ phản hồi", "Đang thực hiện", "Đang review", "Đang test", "Xong", "Đã duyệt"]);
    expect(list.filter((o) => o.builtIn).map((o) => o.id)).toEqual(["todo", "doing", "done"]);
    expect(list.find((o) => o.id === "b")).toMatchObject({ group: "done", builtIn: false, color: "blue" });
  });
  it("has the three built-in priorities and then the ones the person made, in the order they were made", () => {
    expect(prioOptions([prio("a", "Khẩn cấp"), prio("b", "Có thể bỏ")]).map((o) => o.name)).toEqual(["Cao", "Trung bình", "Thấp", "Khẩn cấp", "Có thể bỏ"]);
    expect(prioOptions([]).every((o) => o.builtIn)).toBe(true);
  });
});

describe("the status or priority a task shows", () => {
  const custom = [status("a", "Đang review", "doing")];
  it("shows the built-in one of its group when it points to none", () => {
    expect(statusOf({ status: "todo" }, custom)).toMatchObject({ id: "todo", name: "Chưa bắt đầu", builtIn: true });
    expect(statusOf({ status: "done", statusKey: null }, custom).id).toBe("done");
  });
  it("shows the one it points to", () => {
    expect(statusOf({ status: "doing", statusKey: "a" }, custom)).toMatchObject({ id: "a", name: "Đang review", color: "blue", builtIn: false });
  });
  it("falls back to its group's built-in one when the status was removed, or when the task no longer counts as that status's group", () => {
    expect(statusOf({ status: "doing", statusKey: "gone" }, custom).id).toBe("doing");
    expect(statusOf({ status: "done", statusKey: "a" }, custom).id).toBe("done"); // the task was ticked: it counts as done, not as 'doing'
  });
  it("does the same for a priority", () => {
    const list = [prio("p", "Khẩn cấp")];
    expect(prioOf({ prio: "high" }, list).name).toBe("Cao");
    expect(prioOf({ prio: "mid", prioKey: "p" }, list)).toMatchObject({ id: "p", name: "Khẩn cấp", builtIn: false });
    expect(prioOf({ prio: "mid", prioKey: "gone" }, list).id).toBe("mid");
  });
});

describe("the rules of a name", () => {
  const taken = statusOptions([status("a", "Đang review", "doing")]);
  it("trims it and squeezes the spaces", () => {
    expect(checkOptionName("  Chờ   phản hồi ", taken)).toEqual({ ok: true, name: "Chờ phản hồi" });
  });
  it("refuses an empty name and one that is too long", () => {
    expect(checkOptionName("   ", taken)).toEqual({ ok: false, error: "empty" });
    expect(checkOptionName("x".repeat(OPTION_NAME_MAX + 1), taken)).toEqual({ ok: false, error: "tooLong" });
    expect(checkOptionName("x".repeat(OPTION_NAME_MAX), taken).ok).toBe(true);
  });
  it("refuses a name that is a built-in one or another option's, ignoring case and accents of case", () => {
    expect(checkOptionName("xong", taken)).toEqual({ ok: false, error: "duplicate" });
    expect(checkOptionName("ĐANG REVIEW", taken)).toEqual({ ok: false, error: "duplicate" });
  });
  it("lets an option keep its own name when it is renamed", () => {
    expect(checkOptionName("Đang review", taken, "a").ok).toBe(true);
    expect(checkOptionName("Xong", taken, "a")).toEqual({ ok: false, error: "duplicate" });
  });
  it("refuses a new option once there are too many", () => {
    const many = statusOptions(Array.from({ length: OPTIONS_MAX }, (_, i) => status(`s${i}`, `Mục ${i}`, "todo")));
    expect(checkOptionName("Thêm một", many, undefined, many.length)).toEqual({ ok: false, error: "tooMany" });
    expect(checkOptionName("Mục 3", many, "s3", many.length).ok).toBe(true); // renaming is not adding
  });
});

describe("colors", () => {
  it("has ten, with a name each and a shade, and none repeated", () => {
    expect(OPTION_COLORS).toHaveLength(10);
    expect(new Set(OPTION_COLORS.map((c) => c.id)).size).toBe(10);
    expect(new Set(OPTION_COLORS.map((c) => c.hex)).size).toBe(10);
    expect(OPTION_COLORS.map((c) => c.name)).toEqual(["Mặc định", "Xám", "Nâu", "Cam", "Vàng", "Xanh lá", "Xanh lam", "Tím", "Hồng", "Đỏ"]);
  });
  it("makes a pill whose text reads at 4.5:1 on its tint, for every one of them", () => {
    for (const c of OPTION_COLORS) {
      const { bg, fg } = pillColors(c.hex);
      expect(contrast(fg, bg), c.name).toBeGreaterThanOrEqual(4.5);
    }
  });
  it("gives a new option the next color in turn, never a neutral one", () => {
    const first = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(nextOptionColor);
    expect(first.slice(0, 3)).toEqual(["blue", "green", "purple"]);
    expect(first[8]).toBe(first[0]);
    expect(first.some((c) => c === "default" || c === "gray")).toBe(false);
  });
});

describe("comparing two sets of options", () => {
  it("is equal for the same content and different for another", () => {
    const a = { status: [status("a", "A", "todo")], prio: [] };
    expect(sameOptions(a, { status: [status("a", "A", "todo")], prio: [] })).toBe(true);
    expect(sameOptions(a, { status: [status("a", "A", "done")], prio: [] })).toBe(false);
  });
});
