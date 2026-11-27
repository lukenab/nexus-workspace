import type { OptionColor, StatusGroup } from "@/types/plan-options";

/**
 * The colors an option can have, with the name shown in the color list and the base shade. The pill is a faint tint of the shade with
 * the text in the same color made darker until it reads at 4.5:1 (lib/subjects.ts `pillColors`, checked for all ten in a test).
 */
export const OPTION_COLORS: { id: OptionColor; name: string; hex: string }[] = [
  { id: "default", name: "Mặc định", hex: "#56655f" },
  { id: "gray", name: "Xám", hex: "#8a9592" },
  { id: "brown", name: "Nâu", hex: "#8a6b45" },
  { id: "orange", name: "Cam", hex: "#d9772b" },
  { id: "yellow", name: "Vàng", hex: "#b87a12" },
  { id: "green", name: "Xanh lá", hex: "#3a8a5a" },
  { id: "blue", name: "Xanh lam", hex: "#3a73b8" },
  { id: "purple", name: "Tím", hex: "#7a56c4" },
  { id: "pink", name: "Hồng", hex: "#c96fa8" },
  { id: "red", name: "Đỏ", hex: "#c2453c" },
];
export const OPTION_COLOR_IDS = OPTION_COLORS.map((c) => c.id) as [OptionColor, ...OptionColor[]];
export const optionHex = (color: OptionColor): string => OPTION_COLORS.find((c) => c.id === color)?.hex ?? OPTION_COLORS[0].hex;

/** The most options a person may add to one field, and the longest name of one. */
export const OPTIONS_MAX = 30;
export const OPTION_NAME_MAX = 30;

/** What a status counts as, in the words of the edit panel. */
export const STATUS_GROUP_LABEL: Record<StatusGroup, string> = { todo: "Chưa bắt đầu", doing: "Đang thực hiện", done: "Hoàn thành" };

export const OPTION_COPY = {
  searchPlaceholder: "Chọn hoặc tạo một tùy chọn",
  create: (name: string) => `Tạo “${name}”`,
  none: "Chưa có tùy chọn nào",
  edit: (name: string) => `Sửa tùy chọn ${name}`,
  name: "Tên",
  color: "Màu sắc",
  countsAs: "Tính là",
  remove: "Xóa",
  done: "Xong",
  empty: "Hãy nhập tên.",
  tooLong: `Tên tối đa ${OPTION_NAME_MAX} ký tự.`,
  duplicate: "Đã có tùy chọn trùng tên.",
  tooMany: `Tối đa ${OPTIONS_MAX} tùy chọn.`,
  builtIn: "Có sẵn",
  addToGroup: (group: string) => `Thêm trạng thái vào nhóm ${group}`,
  newPlaceholder: "Tên mới",
  add: "Thêm mới",
  addHint: "Enter để tạo · Esc để hủy",
} as const;
