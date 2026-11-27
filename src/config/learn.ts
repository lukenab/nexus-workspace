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
  serverNoteAi: "Bộ thẻ, tài liệu và số liệu ôn tập được lưu trên máy chủ. Câu hỏi tạo từ tài liệu do AI viết: hãy xem lại trước khi lưu.",
  serverNote: "Bộ thẻ, tài liệu và số liệu ôn tập được lưu trên máy chủ. Câu hỏi tạo từ tài liệu hiện vẫn là nội dung mẫu, chưa có AI.",
  sessionDone: "Xong phiên học",
  sessionDoneSub: (seen: number, right: number) => `Đã xem ${seen} mục, nhớ đúng ${right}.`,
  right: "Chính xác.",
  wrong: "Chưa đúng.",
} as const;

/** Making cards with AI (the dialog "Tạo bộ thẻ từ tài liệu" and "Giải thích thêm" in a session). */
export const AI_COPY = {
  create: "Tạo bằng AI",
  optional: "(không bắt buộc)",
  focusLabel: "Tập trung vào",
  focusHint: "Ví dụ: chương 3, hoặc “thì hiện tại hoàn thành”",
  pagesLabel: "Chỉ dùng trang (hoặc slide)",
  pagesBad: "Nhập cả hai số, từ trang nhỏ đến trang lớn.",
  noFileDocs: "Chưa có tài liệu nào có tệp",
  noneLeft: "Hết lượt hôm nay",
  left: (n: number, limit: number) => `Còn ${n}/${limit} lượt hôm nay.`,
  note: (mb: number) => `Tài liệu tối đa ${mb} MB. Bạn sẽ xem lại và bỏ mục chưa đúng trước khi lưu.`,
  consent: (provider: string) => `Tôi đồng ý gửi tài liệu tôi chọn tới ${provider} để tạo thẻ. Chỉ nội dung tài liệu được gửi, không kèm tên hay email của tôi.`,
  workingTitle: "AI đang tạo bộ thẻ",
  working: (name: string) => (name ? `Đang đọc “${name}”…` : "Đang đọc tài liệu…"),
  workingNote: "Thường mất từ 20 đến 60 giây. Nếu bạn đóng cửa sổ này, kết quả sẽ không được giữ lại.",
  failedTitle: "Chưa tạo được bộ thẻ",
  failed: "Không tạo được bộ thẻ. Hãy thử lại. Lượt của bạn không bị tính.",
  tooLong: "Việc tạo bộ thẻ mất quá lâu. Lượt của bạn sẽ được hoàn lại, hãy thử lại sau.",
  tryAgain: "Thử lại",
  reviewTitle: "Xem lại trước khi lưu",
  reviewNote: "AI có thể sai hoặc hiểu lệch tài liệu. Hãy bỏ tick những mục chưa đúng và sửa chữ nếu cần. Mục nào có ghi nguồn thì đối chiếu được với tài liệu.",
  save: (n: number) => (n === 0 ? "Chọn ít nhất một mục" : `Lưu ${n} mục`),
  redo: "Tạo lại",
  saved: (n: number) => `Đã tạo bộ thẻ gồm ${n} mục`,
  explain: "Giải thích thêm",
  explaining: "Đang giải thích…",
  explainWarn: "AI có thể sai. Hãy đối chiếu với tài liệu của bạn.",
  explainLeft: (n: number) => `Còn ${n} lượt giải thích hôm nay.`,
  explainConsent: (provider: string) => `Nội dung của thẻ này sẽ được gửi tới ${provider} để giải thích. Đồng ý và giải thích`,
} as const;
