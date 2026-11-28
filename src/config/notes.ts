import type { NoteBlock, NoteCategory, NoteTemplateId } from "@/types/nexus";

export const NOTE_CATEGORIES: NoteCategory[] = [
  { id: "inbox", name: "Hộp thư", color: "#8a9592" },
  { id: "swd", name: "SWD392", color: "#7a56c4" },
  { id: "mma", name: "MMA301", color: "#3a73b8" },
  { id: "sdn", name: "SDN302", color: "#3a8a5a" },
  { id: "exe", name: "EXE101", color: "#c2453c" },
  { id: "idea", name: "Ý tưởng", color: "#d9962b" },
  { id: "personal", name: "Cá nhân", color: "#a07b3c" },
  { id: "meet", name: "Ghi chú họp", color: "#1f6f78" },
];

/** Pseudo-category shown first in the "MỤC" column. */
export const ALL_NOTES = { id: "all", name: "Tất cả ghi chú", color: "#56655f" } as const;
/** Fallback when a note points to a deleted category. */
export const INBOX_ID = "inbox";
/** Hộp thư: always the first category, and the only one a new person has. On the server it is no row, just "no category". */
export const INBOX_CATEGORY: NoteCategory = NOTE_CATEGORIES[0];

/** New categories take colors from this ring. */
export const NEW_CATEGORY_COLORS = ["#5a8fd8", "#c96fa8", "#4aa39a", "#b98a3a"];

export const NOTE_TEMPLATES: Record<NoteTemplateId, { label: string; blocks: NoteBlock[] }> = {
  blank: { label: "Trống", blocks: [] },
  lesson: {
    label: "Bài học",
    blocks: [
      { k: "h", text: "Mục tiêu bài học" },
      { k: "h", text: "Ý chính" },
      { k: "check", items: [{ t: "Ôn lại sau 1 ngày", done: false }] },
    ],
  },
  meet: {
    label: "Ghi chú họp",
    blocks: [
      { k: "p", text: "Thành phần, thời gian:" },
      { k: "h", text: "Quyết định" },
      { k: "h", text: "Việc cần làm" },
      { k: "check", items: [{ t: "Việc 1", done: false }] },
    ],
  },
};
export const NOTE_TEMPLATE_ORDER: NoteTemplateId[] = ["blank", "lesson", "meet"];

export const NOTE_MESSAGES = {
  justEdited: "Vừa xong",
  noContent: "Chưa có nội dung",
  untitled: "Chưa đặt tên",
  needTitle: "Đặt tiêu đề cho ghi chú trước nhé.",
  emptyCategory: "Mục này chưa có ghi chú. Bấm “+ Ghi chú mới” để bắt đầu.",
  noLinkedTasks: "Chưa có. Liên kết từ cửa sổ chi tiết của một việc.",
} as const;

/** The note editor: adding, moving and removing blocks. */
export const EDITOR_COPY = {
  draftPlaceholder: "Viết tiếp… Enter để thêm vào ghi chú, Shift+Enter xuống dòng. Gõ # cho tiêu đề, > cho trích dẫn, [] cho việc cần làm.",
  draftLabel: "Viết tiếp",
  addLabel: "Thêm vào ghi chú",
  add: { p: "Đoạn", h: "Tiêu đề", check: "Việc cần làm", code: "Code", quote: "Trích dẫn" } as Record<NoteBlock["k"], string>,
  blockLabel: { p: "Đoạn văn", h: "Tiêu đề", check: "Danh sách việc cần làm", code: "Code", quote: "Trích dẫn" } as Record<NoteBlock["k"], string>,
  toolsFor: "Công cụ khối",
  moveUp: "Chuyển lên",
  moveDown: "Chuyển xuống",
  removeBlock: "Xóa khối này",
  addItem: "Thêm mục",
  removeItem: "Xóa mục",
  itemLabel: "Việc cần làm",
  deleteNote: "Xóa",
  category: "Mục",
  edited: "Sửa lần cuối",
  linked: "Việc liên kết",
} as const;

/** Renaming and deleting a category ("mục"). */
export const CATEGORY_COPY = {
  rename: (name: string) => `Đổi tên mục ${name}`,
  renameField: "Tên mục",
  remove: (name: string) => `Xóa mục ${name}`,
  removed: (name: string, notes: number) => (notes > 0 ? `Đã xóa mục “${name}”. ${notes} ghi chú chuyển về Hộp thư.` : `Đã xóa mục “${name}”.`),
  restored: (name: string) => `Đã khôi phục mục “${name}”.`,
  undo: "Hoàn tác",
  emptyName: "Hãy đặt tên cho mục.",
  tooLong: (max: number) => `Tên mục tối đa ${max} ký tự.`,
  reserved: "Tên này đã dùng cho Hộp thư.",
  taken: "Đã có mục tên này.",
} as const;

export const NOTE_ICONS = {
  pin: "M12 17v5M9 3h6l-1 6 3 3v2H7v-2l3-3z",
  doc: "M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5",
  back: "M15 18l-6-6 6-6",
  archive: "M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4",
  edit: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  trash: "M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6",
  plus: "M12 5v14M5 12h14",
  up: "M6 15l6-6 6 6",
  down: "M6 9l6 6 6-6",
} as const;

/** Longest name of a category, and the name reserved for the pseudo-category of notes without one. */
export const NOTE_CATEGORY_NAME_MAX = 40;
export const NOTE_CATEGORY_RESERVED_NAME = "Hộp thư";
