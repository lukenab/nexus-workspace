/** The eight colors a subject can have (white text and a tinted background both stay readable, see lib/subjects.test.ts). */
export const SUBJECT_PALETTE = ["#7a56c4", "#3a73b8", "#3a8a5a", "#c2453c", "#b87a12", "#1f6f78", "#c96fa8", "#6b7a2e"] as const;

export const SUBJECT_NAME_MAX = 30;

/** Colors the four default courses used to have, so a person's existing subjects keep their look when they are migrated. */
export const LEGACY_SUBJECT_COLORS: Record<string, string> = {
  SWD392: "#7a56c4",
  MMA301: "#3a73b8",
  SDN302: "#3a8a5a",
  EXE101: "#c2453c",
  "Tiếng Anh": "#b87a12",
};

export const SUBJECT_MESSAGES = {
  empty: "Hãy nhập tên môn.",
  tooLong: `Tên môn tối đa ${SUBJECT_NAME_MAX} ký tự.`,
  duplicate: "Đã có môn trùng tên.",
  reserved: "“Cá nhân” là nhãn của việc không thuộc môn nào.",
  notFound: "Không tìm thấy môn này.",
  inUse: "Môn đang có dữ liệu. Hãy lưu trữ thay vì xóa.",
  created: (name: string) => `Đã tạo môn “${name}”`,
  renamed: (name: string) => `Đã đổi tên thành “${name}”`,
  archived: (name: string) => `Đã lưu trữ môn “${name}”`,
  unarchived: (name: string) => `Đã bỏ lưu trữ môn “${name}”`,
  removed: (name: string) => `Đã xóa môn “${name}”`,
} as const;

export const SUBJECT_COPY = {
  tab: "Môn học",
  tabDesc: "Tạo và quản lý môn dùng cho Kế hoạch và Học tập.",
  newName: "Tên môn mới",
  add: "Thêm môn",
  empty: "Chưa có môn nào. Thêm môn đầu tiên để dùng cho Kế hoạch và Học tập.",
  archivedHeading: "Đã lưu trữ",
  personal: "Cá nhân",
  archivedTag: "(đã lưu trữ)",
  noSubject: "Không có môn",
  newInMenu: "+ Môn mới",
  create: "Tạo",
  namePlaceholder: "Tên môn",
  addHint: "Nhấn Enter để tạo.",
  noData: "Chưa có dữ liệu",
  usage: (decks: number, docs: number, tasks: number) => `${decks} bộ thẻ · ${docs} tài liệu · ${tasks} việc`,
} as const;

/** How long a notice with "Hoàn tác" stays (the same 5.5 s as the other undo notices). */
export const SUBJECT_UNDO_MS = 5500;
