import type { DeckKind, Grade, LearnTab } from "@/types/learn";

export const LEARN_TABS: { id: LearnTab; label: string }[] = [
  { id: "review", label: "Ôn tập" },
  { id: "decks", label: "Flashcard" },
  { id: "docs", label: "Tài liệu" },
  { id: "progress", label: "Tiến độ" },
];

export const ALL_SUBJECTS = "all";

export const KIND_LABEL: Record<DeckKind, string> = { cards: "Flashcard", quiz: "Trắc nghiệm" };

/** Learning a deck that can be studied both ways: the window that asks how. */
export const MODE_COPY = {
  title: (review: boolean, deck: string) => `${review ? "Ôn" : "Học"} “${deck}”`,
  ask: "Chọn cách bạn muốn học bộ này.",
  flashcard: "Flashcard",
  flashcardText: "Lật thẻ để xem đáp án rồi tự chấm mức nhớ: Quên, Khó, Nhớ, Dễ.",
  quiz: "Trắc nghiệm",
  quizText: "Mỗi thẻ có 4 lựa chọn, gồm đáp án đúng và 3 đáp án lấy từ các thẻ khác trong bộ.",
} as const;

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

export const LEARN_COPY = {
  panel: "Học tập",
  tabs: "Mục học tập",
  subject: "Môn",
  allSubjects: "Tất cả môn",
  newDeck: "+ Flashcard mới",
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
  sessionDone: "Xong phiên học",
  sessionDoneSub: (seen: number, right: number) => `Đã xem ${seen} mục, nhớ đúng ${right}.`,
  right: "Chính xác.",
  wrong: "Chưa đúng.",
} as const;

/** Writing and importing decks by hand (the editor and "Nhập"). */
export const EDIT_COPY = {
  newTitle: "Tạo bộ thẻ mới",
  editTitle: "Sửa bộ thẻ",
  name: "Tên bộ thẻ",
  namePlaceholder: "Ví dụ: Design Pattern, chương 3",
  nameMissing: "Hãy đặt tên cho bộ thẻ.",
  noItems: "Hãy thêm ít nhất một thẻ có nội dung.",
  kind: "Loại",
  kindFixed: "Loại bộ thẻ không đổi được sau khi tạo.",
  term: "Thuật ngữ",
  definition: "Định nghĩa",
  question: "Câu hỏi",
  option: (n: number) => `Lựa chọn ${n}`,
  rightOption: (n: number) => `Lựa chọn ${n} là đáp án đúng`,
  addOption: "+ Thêm lựa chọn",
  removeOption: (n: number) => `Xóa lựa chọn ${n}`,
  note: "Ghi chú hoặc giải thích",
  addNote: "+ Ghi chú",
  addCard: "+ Thêm thẻ",
  addQuestion: "+ Thêm câu hỏi",
  removeRow: (n: number) => `Xóa mục ${n}`,
  count: (n: number, quiz: boolean) => `${n} ${quiz ? "câu hỏi" : "thẻ"}`,
  save: "Lưu bộ thẻ",
  cancel: "Hủy",
  import: "Nhập",
  ai: "Tạo bằng AI",
  saved: (title: string) => `Đã lưu “${title}”`,
  tooMany: (max: number) => `Một bộ thẻ có tối đa ${max} mục.`,
  editDeck: "Sửa bộ thẻ",
} as const;

export const IMPORT_COPY = {
  title: "Nhập từ văn bản hoặc tệp",
  paste: "Dán dữ liệu của bạn vào đây",
  placeholder: "Mỗi dòng một thẻ, thuật ngữ và định nghĩa cách nhau bằng một dấu Tab.\nVí dụ:\napple\ttáo\nbanana\tchuối",
  pickFile: "Chọn tệp (.txt, .csv, .tsv, .json)",
  fileTooBig: "Tệp lớn quá (tối đa 2 MB).",
  fileError: "Không đọc được tệp này.",
  formats: { delimited: "Thuật ngữ và định nghĩa", json: "JSON", mc: "Trắc nghiệm dạng văn bản" },
  detected: (label: string) => `Đã nhận dạng: ${label}`,
  between: "Giữa thuật ngữ và định nghĩa",
  rows: "Giữa các thẻ",
  tab: "Tab",
  comma: "Dấu phẩy",
  newline: "Dòng mới",
  semicolon: "Dấu chấm phẩy",
  custom: "Tùy chọn",
  customLabel: "Ký tự tùy chọn",
  preview: (n: number) => `Xem trước · ${n} mục`,
  more: (n: number) => `và ${n} mục nữa`,
  skipped: (n: number) => `Bỏ qua ${n} dòng không dùng được (thiếu định nghĩa, hoặc câu trắc nghiệm không có đáp án đúng).`,
  truncated: (max: number) => `Chỉ nhập ${max} mục đầu.`,
  repeated: (n: number) => `${n} mục trùng lặp (cùng thuật ngữ và cùng định nghĩa).`,
  dropRepeated: "Bỏ các mục trùng, giữ mục đầu tiên",
  nothing: "Chưa có mục nào để nhập.",
  apply: (n: number) => `Nhập ${n} mục`,
  back: "Quay lại",
  wrongKind: (deck: string, data: string) => `Bộ thẻ này là ${deck}, còn dữ liệu là ${data}. Hãy nhập vào một bộ thẻ cùng loại.`,
  copyPrompt: "Sao chép lời nhắc cho chatbot",
  copied: "Đã sao chép lời nhắc. Dán vào Gemini hoặc ChatGPT cùng nội dung bạn muốn học, rồi dán kết quả vào đây.",
  prompt: `Hãy tạo bộ thẻ ôn tập từ nội dung tôi gửi bên dưới và chỉ trả về MỘT đối tượng JSON, không giải thích thêm, theo khuôn:
{"title":"tên ngắn của bộ thẻ","kind":"cards","items":[{"q":"câu hỏi hoặc thuật ngữ","a":"đáp án hoặc định nghĩa","ex":"ghi chú ngắn (không bắt buộc)"}]}
Nếu tôi muốn trắc nghiệm thì dùng "kind":"quiz" và mỗi mục có "opts" (các lựa chọn) cùng "ans" (vị trí đáp án đúng, bắt đầu từ 0), ví dụ: {"q":"Singleton đảm bảo điều gì?","opts":["A","B","C","D"],"ans":1,"ex":"giải thích ngắn"}.
Chỉ dùng thông tin có trong nội dung. Viết bằng ngôn ngữ của nội dung. Mỗi mục chỉ hỏi một ý. Tạo khoảng 20 mục.`,
} as const;

/** A round of multiple choice: the choices before it, and the screens of the round. */
export const QUIZ_COPY = {
  title: "Luyện trắc nghiệm",
  modeLabel: "Phương thức",
  modes: {
    quick: { name: "Luyện nhanh", text: "Hoàn thành toàn bộ câu hỏi trong một lượt. Câu sai được ôn lại một lần ở cuối.", badge: "" },
    spaced: { name: "Học ngắt quãng", text: "Câu sai được lặp lại xen kẽ cho đến khi trả lời đúng 2 lần.", badge: "Khuyên dùng" },
  },
  optionsLabel: "Tùy chọn",
  shuffle: { label: "Xáo trộn", hint: "Sắp xếp câu hỏi theo thứ tự ngẫu nhiên" },
  dueOnly: { label: "Chỉ thẻ đến hạn", hint: "Chỉ gồm các thẻ đã đến lịch ôn hôm nay" },
  hardOnly: { label: "Chỉ thẻ khó", hint: "Chỉ gồm các thẻ từng trả lời sai hoặc được đánh giá là khó" },
  reverse: { label: "Đảo chiều", hint: "Hiển thị định nghĩa và chọn thuật ngữ tương ứng" },
  count: (n: number) => `${n} câu hỏi`,
  loading: "Đang tải…",
  none: "Chưa có câu hỏi phù hợp với tùy chọn đã chọn.",
  start: "Bắt đầu",
  cancel: "Hủy",
  resume: {
    title: "Lượt đang làm dở",
    summary: (mode: string, cleared: number, cards: number) => `${mode} · đã hoàn thành ${cleared}/${cards}`,
    go: "Tiếp tục",
    restart: "Bắt đầu lại",
    restartNote: "Bắt đầu lại sẽ ghi nhận các thẻ sai chưa hoàn thành là “Quên”.",
  },
  saved: (cleared: number, cards: number) => `Đã lưu tiến độ: ${cleared}/${cards} câu`,
  scope: { all: "Toàn bộ thẻ", due: "Thẻ đến hạn", hard: "Thẻ khó", wrong: "Ôn lại câu sai" },
  scopeLine: (scope: string, cards: number) => `${scope} · ${cards} thẻ`,
  progress: (cleared: number, cards: number) => `Đã hoàn thành ${cleared}/${cards} thẻ`,
  masteredHint: "Số thẻ đã hoàn thành",
  totalHint: "Tổng số thẻ trong lượt này",
  previous: "Câu trước",
  next: "Tiếp tục",
  results: "Xem kết quả",
  skip: "Bỏ qua",
  skipHint: "Chuyển câu này xuống cuối danh sách.",
  dotsLabel: "Danh sách câu hỏi",
  dot: (n: number, state: "right" | "wrong" | "todo") => `Câu ${n}${state === "right" ? ", đã đúng" : state === "wrong" ? ", đã sai" : ", chưa trả lời"}`,
  again: (need: number) => `Ôn lại · cần đúng thêm ${need} lần`,
  answers: "Các đáp án",
  right: "Chính xác.",
  wrong: "Chưa chính xác.",
  wrongSpaced: "Câu này sẽ xuất hiện lại sau vài câu.",
  wrongQuick: "Câu này sẽ được ôn lại ở cuối lượt.",
  done: "Hoàn thành",
  doneSummary: (cards: number, rightFirst: number) => `Đúng ngay lần đầu: ${rightFirst}/${cards} thẻ (${Math.round((rightFirst / Math.max(1, cards)) * 100)}%)`,
  doneSpaced: (relearned: number) => (relearned > 0 ? `${relearned} thẻ đã được ôn lại cho đến khi nhớ.` : "Không có thẻ nào cần ôn lại."),
  retryWrong: (n: number) => `Ôn lại ${n} câu sai`,
  close: "Đóng",
} as const;

/** A round of flashcards left half way: the card that offers to go on, and the notice when it is left. */
export const FLASH_COPY = {
  resumeTitle: "Lượt đang làm dở",
  summary: (done: number, total: number) => `Flashcard · đã học ${done}/${total} thẻ`,
  go: "Tiếp tục",
  restart: "Bắt đầu lại",
  restartNote: "Điểm đã chấm cho các thẻ trước đó vẫn được giữ nguyên.",
  saved: (done: number, total: number) => `Đã lưu tiến độ: ${done}/${total} thẻ`,
} as const;
