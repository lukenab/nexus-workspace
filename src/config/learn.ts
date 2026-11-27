import type { DeckKind, Grade, LearnTab } from "@/types/learn";

export const LEARN_TABS: { id: LearnTab; label: string }[] = [
  { id: "review", label: "Ôn tập" },
  { id: "decks", label: "Bộ thẻ" },
  { id: "docs", label: "Tài liệu" },
  { id: "progress", label: "Tiến độ" },
];

export const ALL_SUBJECTS = "all";

export const KIND_LABEL: Record<DeckKind, string> = { cards: "Thẻ ghi nhớ", quiz: "Trắc nghiệm" };

export const GRADES: { grade: Grade; label: string }[] = [
  { grade: 0, label: "Quên" },
  { grade: 1, label: "Khó" },
  { grade: 2, label: "Nhớ" },
  { grade: 3, label: "Dễ" },
];

/** Spaced repetition. */
export const MIN_EASE = 1.3;
export const START_EASE = 2.5;
/** An item whose interval reached this many days counts as learnt. */
export const MASTERED_DAYS = 7;
/** Estimated time for one item, for "Khoảng N phút" and "Thời gian học". */
export const SECONDS_PER_ITEM = 25;
/** "Tiếp tục học": how many recent decks. */
export const RECENT_DECKS = 3;
/** Days of review history kept. */
export const LOG_KEEP_DAYS = 60;
/** Days shown in the chart and in the 7-day statistics. */
export const CHART_DAYS = 7;

export const GEN_COUNTS = [5, 10, 20] as const;
/** The preview creates this many sample items whatever the count chosen. */
export const GEN_SAMPLE_ITEMS = 5;
export const GEN_DELAY_MS = 1200;

export const LEARN_COPY = {
  panel: "Học tập",
  tabs: "Mục học tập",
  subject: "Môn",
  allSubjects: "Tất cả môn",
  newDeck: "+ Bộ thẻ mới",
  fromDoc: "+ Tạo từ tài liệu",
  addDoc: "+ Thêm tài liệu",
  makeQuestions: "Tạo câu hỏi",
  today: "Ôn tập hôm nay",
  dueUnit: "mục đến hạn",
  start: "Bắt đầu ôn",
  allDone: "Đã ôn xong",
  nothingDue: "Hôm nay không còn mục nào đến hạn.",
  minutes: (n: number) => `Khoảng ${n} phút`,
  keepGoing: "Tiếp tục học",
  noDecks: "Chưa có bộ thẻ nào cho môn này.",
  noDocs: "Không có tài liệu nào khớp.",
  searchDocs: "Tìm tài liệu",
  loading: "Đang tải…",
  review: "Ôn",
  study: "Học",
  masteredBySubject: "Đã thuộc theo môn",
  previewNote: "Bản xem trước: bộ thẻ và nội dung được lưu ngay trên trình duyệt này; chưa có AI tạo câu hỏi thật.",
  deckDone: "Đã tạo bộ thẻ (nội dung mẫu)",
  docAdded: "Đã thêm tài liệu (bản xem trước)",
  docUploading: (name: string) => `Đang tải lên ${name}…`,
  docUploaded: (name: string) => `Đã thêm ${name}`,
  openDoc: "Mở",
  removeDoc: "Xóa",
  removeDocTitle: "Xóa tài liệu?",
  removeDocBody: "Tệp sẽ bị xóa hẳn khỏi kho lưu trữ và không khôi phục được. Các bộ thẻ đã tạo từ tài liệu này vẫn giữ nguyên.",
  removeDocCancel: "Hủy",
  removeDocConfirm: "Xóa tài liệu",
  removingDoc: "Đang xóa…",
  docRemoved: (name: string) => `Đã xóa ${name}`,
  serverNote: "Bộ thẻ, tài liệu và số liệu ôn tập được lưu trên máy chủ. Câu hỏi tạo từ tài liệu hiện vẫn là nội dung mẫu, chưa có AI.",
  sessionDone: "Xong phiên học",
  sessionDoneSub: (seen: number, right: number) => `Đã xem ${seen} mục, nhớ đúng ${right}.`,
  right: "Chính xác.",
  wrong: "Chưa đúng.",
} as const;
