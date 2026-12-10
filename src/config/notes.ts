import type { BlockKind } from "@/lib/note-blocks";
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
  newNote: "Ghi chú mới",
} as const;

/** The note editor: the blocks of the text. */
export const EDITOR_COPY = {
  draftLabel: "Viết tiếp",
  add: { p: "Đoạn", h: "Tiêu đề", check: "Việc cần làm", bullet: "Danh sách dấu chấm", number: "Danh sách đánh số", code: "Code", quote: "Trích dẫn", table: "Bảng" } as Record<BlockKind, string>,
  blockLabel: { p: "Đoạn văn", h: "Tiêu đề", check: "Danh sách việc cần làm", bullet: "Danh sách dấu chấm", number: "Danh sách đánh số", code: "Code", quote: "Trích dẫn", table: "Bảng" } as Record<BlockKind, string>,
  /** The frame of code: the small label (the language), and the button that copies it. */
  codeToText: "Đổi thành khung chữ",
  codeLang: "Ngôn ngữ",
  codeLangPlaceholder: "Nhãn (json, text…)",
  copyCode: "Sao chép",
  copiedCode: "Đã sao chép.",
  copyFailed: "Chưa sao chép được.",
  /** The label of one item of a list with bullets. */
  bulletItemLabel: "Mục trong danh sách",
  itemLabel: "Việc cần làm",
  edited: "Sửa lần cuối",
  linked: "Việc liên kết",
  linkedCount: (n: number) => `${n} việc`,
} as const;

/** The toolbar of the note editor (every button is an icon, so each needs its name). */
/** The gallery of the two list buttons of the toolbar (the arrow beside each): how the items are marked. */
export const LIST_COPY = {
  more: { bullet: "Kiểu dấu chấm", number: "Kiểu đánh số" },
  /** What a style is called, and the three marks it gives to the first items (a bullet is the same one each time). */
  style: {
    disc: { name: "Chấm tròn đặc", sample: ["•", "•", "•"] },
    circle: { name: "Chấm tròn rỗng", sample: ["◦", "◦", "◦"] },
    square: { name: "Ô vuông đặc", sample: ["▪", "▪", "▪"] },
    decimal: { name: "Số 1. 2. 3.", sample: ["1.", "2.", "3."] },
    paren: { name: "Số 1) 2) 3)", sample: ["1)", "2)", "3)"] },
    lower: { name: "Chữ thường a. b. c.", sample: ["a.", "b.", "c."] },
    upper: { name: "Chữ hoa A. B. C.", sample: ["A.", "B.", "C."] },
    lroman: { name: "La Mã thường i. ii. iii.", sample: ["i.", "ii.", "iii."] },
    uroman: { name: "La Mã hoa I. II. III.", sample: ["I.", "II.", "III."] },
  },
} as const;

/** The frame around text (the button of the toolbar and its colors). */
export const FRAME_COPY = {
  button: "Khung",
  none: "Bỏ khung",
  /** The arrow beside the button: the other colors. */
  more: "Màu khung",
  color: ["Xám", "Xanh dương", "Xanh lá", "Vàng", "Đỏ", "Tím"],
  colorLabel: (name: string) => `Khung màu ${name.toLowerCase()}`,
} as const;

export const TOOLBAR_COPY = {
  label: "Định dạng ghi chú",
  insert: "Loại khối",
  format: "Định dạng khối đang sửa",
  align: "Căn lề",
  bold: "In đậm",
  italic: "In nghiêng",
  underline: "Gạch chân",
  color: "Màu chữ",
  noColor: "Màu mặc định",
  size: "Cỡ chữ",
  sizeValue: (px: number | string) => `Cỡ chữ: ${px}`,
  sizeDefaultTag: "Mặc định",
  sizeName: (px: number) => `Cỡ ${px}`,
  caseMenu: "Kiểu chữ",
  caseUpper: "CHỮ HOA",
  caseLower: "chữ thường",
  caseTitle: "Viết Hoa Chữ Cái Đầu",
  highlight: "Tô nền chữ",
  noHighlight: "Bỏ tô nền",
  highlightName: (i: number) => `Tô nền ${i + 1}`,
  colorName: (i: number) => `Màu ${i + 1}`,
  left: "Căn trái",
  center: "Căn giữa",
  right: "Căn phải",
  justify: "Căn đều hai bên",
  attach: "Đính kèm tệp",
  /** The bar that shows above chosen cells (or text highlighted in a cell), like Word's: put rows and columns in, take rows, columns or the table out. */
  tableBar: "Chỉnh bảng",
  /** The words on the bar: "Hàng", "2 hàng", "Tất cả hàng" (the label of the button is "Xóa " and these in lower case). */
  barRows: (n: number, all: boolean) => (all ? "Tất cả hàng" : n > 1 ? `${n} hàng` : "Hàng"),
  barCols: (n: number, all: boolean) => (all ? "Tất cả cột" : n > 1 ? `${n} cột` : "Cột"),
  barTable: "Bảng",
  barInsert: "Chèn",
  barDelete: "Xóa",
  barRowAbove: "Hàng trên",
  barRowBelow: "Hàng dưới",
  barColLeft: "Cột trái",
  barColRight: "Cột phải",
  deleteTable: "Xóa bảng",
  deleteAllNote: "Không còn hàng hoặc cột nào nên cả bảng sẽ bị xóa (Ctrl+Z để lấy lại).",
  tableHint: "Kéo qua các ô, hoặc giữ Shift và bấm, để chọn nhiều ô. Delete xóa chữ trong ô đã chọn, Esc bỏ chọn.",
  rowAbove: "Chèn hàng phía trên",
  rowBelow: "Chèn hàng phía dưới",
  rowDelete: "Xóa hàng",
  colLeft: "Chèn cột bên trái",
  colRight: "Chèn cột bên phải",
  colDelete: "Xóa cột",
  cell: (r: number, c: number) => `Hàng ${r}, cột ${c}`,
  resizeCol: (c: number) => `Độ rộng cột ${c}`,
  resizeHint: "Kéo để đổi độ rộng cột, bấm đúp để chia đều lại",
  undo: "Hoàn tác (Ctrl+Z)",
  redo: "Làm lại (Ctrl+Y)",
  history: "Hoàn tác và làm lại",
  table: "Bảng",
  formatHint: "Định dạng dùng được cho đoạn, tiêu đề và trích dẫn.",
  headingBold: "Tiêu đề luôn in đậm",
  moreActions: "Thao tác khác",
  noteMenu: "Thao tác với ghi chú",
  deleteNote: "Xóa ghi chú",
  pinNote: "Ghim ghi chú",
  unpinNote: "Bỏ ghim",
  categoryMenu: (name: string) => `Thao tác với mục ${name}`,
  inCategory: (name: string) => `Trong mục ${name}`,
  moveTo: "Chuyển đến mục",
  moved: (name: string) => `Đã chuyển ghi chú sang mục “${name}”.`,
  current: "Mục hiện tại",
} as const;

/** Renaming and deleting a category ("mục"). */
export const CATEGORY_COPY = {
  rename: (name: string) => `Đổi tên mục ${name}`,
  renameItem: "Đổi tên",
  removeItem: "Xóa mục",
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
  plus: "M12 5v14M5 12h14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  /** A box with a bar at its left: the frame around text. */
  frame: "M4 5h16v14H4zM4 5v14M8 10h8M8 14h5",
  /** A list with bullets. */
  bullet: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  /** A list with numbers. */
  number: "M10 6h11M10 12h11M10 18h11M4 4.5l1.2-.7V8M3.8 14.2c0-1 2.4-1 2.4.3 0 .9-2.3 1.6-2.4 2.5H6.4M3.8 19c.4-.4 1.1-.4 1.6-.1.5.3.5.9 0 1.2.6.3.6 1-.1 1.4-.5.3-1.2.2-1.6-.2",
  /** A paper plane: sending to other people. */
  send: "M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z",
  /* the toolbar of the note editor */
  p: "M13 4v16M17 4v16M19 4H9.5a4.5 4.5 0 0 0 0 9H13",
  h: "M6 4v16M18 4v16M6 12h12",
  check: "M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17",
  quote: "M10 11H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2-1 3-3 4M20 11h-4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6c0 2-1 3-3 4",
  code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
  table: "M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14",
  bold: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z",
  italic: "M19 4h-9M14 20H5M15 4L9 20",
  underline: "M6 4v6a6 6 0 0 0 12 0V4M4 20h16",
  color: "M5 17L12 3l7 14M8 12h8",
  left: "M3 6h18M3 12h12M3 18h16",
  center: "M3 6h18M7 12h10M5 18h14",
  right: "M3 6h18M9 12h12M5 18h16",
  justify: "M3 6h18M3 12h18M3 18h18",
  case: "M3 20l5.5-13L14 20M5.2 15h6.6M15.5 20l3-7 3 7M16.7 18h3.6",
  highlight: "M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4",
  undo: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  redo: "M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
} as const;

/** The table button of the toolbar: a grid to choose the size of a table, and making a table of the selected text. */
export const TABLE_MENU_COPY = {
  title: "Chèn bảng",
  pick: "Chọn kích thước bảng",
  orPick: "Hoặc chọn kích thước",
  fromSelection: "Chuyển văn bản đã chọn thành bảng",
  gridLabel: "Kích thước bảng",
  cellLabel: (r: number, c: number) => `${r} hàng, ${c} cột`,
  size: (r: number, c: number) => `${r} hàng × ${c} cột`,
} as const;

/** Longest name of a category, and the name reserved for the pseudo-category of notes without one. */
export const NOTE_CATEGORY_NAME_MAX = 40;
export const NOTE_CATEGORY_RESERVED_NAME = "Hộp thư";
