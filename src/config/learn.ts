import type { DeckKind, Grade, LearnTab } from "@/types/learn";

export const LEARN_TABS: { id: LearnTab; label: string }[] = [
  { id: "review", label: "Ôn tập" },
  { id: "decks", label: "Bộ thẻ" },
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

/** The four grades of a flashcard, in the order of their keys; "Khó", "Nhớ" and "Dễ" all mean the card was remembered. */
export const GRADES: { grade: Grade; label: string; hint: string; key: string }[] = [
  { grade: 0, label: "Quên", hint: "Không nhớ ra", key: "1" },
  { grade: 1, label: "Khó", hint: "Nhớ ra, rất chật vật", key: "2" },
  { grade: 2, label: "Nhớ", hint: "Nhớ đúng sau khi nghĩ", key: "3" },
  { grade: 3, label: "Dễ", hint: "Bật ra ngay", key: "4" },
];

/** Spaced repetition. */
export const MIN_EASE = 1.3;
export const START_EASE = 2.5;
/** An item whose interval reached this many days counts as learnt. */
export const MASTERED_DAYS = 7;
/** Estimated time for one item, for "Khoảng N phút" and "Thời gian học". */
export const SECONDS_PER_ITEM = 25;
/** "Tiếp tục học": how many recent decks; the rest are one click away ("Xem tất cả"). */
export const RECENT_DECKS = 5;

/** Cài đặt → Học tập: the daily limits of Ôn tập. 0 is "no limit". */
export const LEARN_SETTINGS_COPY = {
  newTitle: "Mục mới mỗi ngày",
  newDesc: "Số mục chưa học được đưa vào lượt ôn hôm nay. Phần còn lại chờ các ngày sau.",
  newChoices: [5, 10, 20, 30, 50, 100, 0],
  reviewTitle: "Mục ôn tối đa mỗi ngày",
  reviewDesc: "Số mục đã học cần ôn trong một ngày. Mục trễ hạn lâu nhất được ôn trước, phần còn lại chờ ngày sau.",
  reviewChoices: [30, 50, 100, 200, 300, 0],
  noLimit: "Không giới hạn",
  note: "Nút Ôn và Học ở từng bộ thẻ không bị giới hạn.",
} as const;

/** "Tạm dừng ôn" of a deck: the menu items, the window that asks until when, and what the row says while it is on. */
export const PAUSE_COPY = {
  action: "Tạm dừng ôn",
  /** The tooltips of the two items of the menu of a row. */
  actionTip: "Ẩn bộ này khỏi các mục cần ôn và khỏi lượt ôn hôm nay. Tiến độ vẫn được giữ, bạn chọn tạm dừng đến khi nào.",
  resume: "Tiếp tục ôn",
  resumeTip: "Đưa bộ này trở lại các mục cần ôn.",
  title: "Tạm dừng ôn",
  note: "Các mục của bộ này không còn tính là đến hạn và không vào lượt ôn hôm nay. Tiến độ vẫn được giữ nguyên.",
  untilLabel: "Tạm dừng đến khi nào?",
  options: [
    { id: "forever", label: "Đến khi tôi bật lại", days: null },
    { id: "week", label: "1 tuần", days: 7 },
    { id: "twoWeeks", label: "2 tuần", days: 14 },
    { id: "month", label: "1 tháng", days: 30 },
  ],
  pickDay: "Chọn ngày…",
  confirm: "Tạm dừng",
  cancel: "Hủy",
  /** The row: "Tạm dừng", or "Tạm dừng đến 20/12" for one with a last day (`ymd` is 'YYYY-MM-DD'). */
  state: (ymd: string | null) => (ymd ? `Tạm dừng đến ${ymd.slice(8, 10)}/${ymd.slice(5, 7)}` : "Tạm dừng"),
} as const;
/** Days of review history kept. */
export const LOG_KEEP_DAYS = 60;
/** Days shown in the chart and in the 7-day statistics. */
export const CHART_DAYS = 7;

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
  dueUnit: "mục hôm nay",
  /** Under the number of Ôn tập: how it is made up, and what was left for the next days. */
  split: (review: number, fresh: number) => [review > 0 && `${review} cần ôn`, fresh > 0 && `${fresh} mới`].filter(Boolean).join(" · "),
  /** The "i" next to the number, shown when some of what is due waits for the next days: the limits of the day, how many wait, and where to change them. */
  limitInfo: {
    label: "Vì sao hôm nay chỉ có chừng này mục?",
    title: "Giới hạn hôm nay",
    newRow: "Mục mới",
    reviewRow: "Mục ôn",
    perDay: (n: number) => (n > 0 ? `${n} / ngày` : "Không giới hạn"),
    waiting: (n: number) => `${n} mục chờ các ngày sau`,
    change: "Đổi giới hạn",
  },
  /** The offer for a deck that was left alone for a long time: a spread over the next days, a pause, or leave it. */
  neglect: {
    label: "Bộ thẻ trễ lâu",
    text: (title: string, n: number) => `${title}: ${n} mục đã trễ hơn 14 ngày.`,
    spread: "Rải ra 7 ngày",
    pause: "Tạm dừng",
    dismiss: "Để sau",
    spreadTip: "Chia các mục trễ lâu đều ra 7 ngày tới, mục trễ nhất ôn trước. Tiến độ không đổi.",
    spreadDone: (n: number) => `Đã rải ${n} mục ra 7 ngày tới.`,
  },
  limitDone: "Hôm nay bạn đã ôn đủ số mục. Muốn ôn thêm, bấm Ôn hoặc Học ở từng bộ thẻ.",
  start: "Bắt đầu ôn",
  allDone: "Đã ôn xong",
  nothingDue: "Hôm nay không còn mục nào đến hạn.",
  minutes: (n: number) => `Khoảng ${n} phút`,
  keepGoing: "Tiếp tục học",
  /**
   * The bar of a deck row: how many items were answered right, wrong (the last answer was "Quên") and not at all yet. A deck of flashcards has no right or wrong answer, the person grades
   * themselves, so it says "nhớ" and "quên"; a quiz says "đúng" and "sai".
   */
  bar: {
    right: (n: number, kind: DeckKind) => (kind === "quiz" ? `${n} đúng` : `${n} nhớ`),
    wrong: (n: number, kind: DeckKind) => (kind === "quiz" ? `${n} sai` : `${n} quên`),
    fresh: (n: number) => `${n} mục chưa làm`,
    empty: "Chưa có mục",
    label: (title: string) => `Tiến độ ${title}`,
    text: (r: number, w: number, f: number, total: number, kind: DeckKind) =>
      kind === "quiz" ? `${r} đúng, ${w} sai, ${f} chưa làm, trên ${total} mục` : `${r} nhớ, ${w} quên, ${f} chưa làm, trên ${total} mục`,
    /** The tooltip: the counts only, short. */
    tip: (r: number, w: number, f: number, total: number, kind: DeckKind) =>
      `${r} ${kind === "quiz" ? "đúng" : "nhớ"} · ${w} ${kind === "quiz" ? "sai" : "quên"} · ${f} chưa làm (${total} mục)`,
  },
  seeAll: (n: number) => `Xem tất cả ${n} bộ thẻ`,
  /** The round button that makes the window of a round of study fill the screen, and gives it back. */
  expand: "Mở rộng toàn màn hình",
  shrink: "Thu nhỏ cửa sổ",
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
  import: "Nhập hàng loạt",
  ai: "Tạo bằng AI",
  saved: (title: string) => `Đã lưu “${title}”`,
  tooMany: (max: number) => `Một bộ thẻ có tối đa ${max} mục.`,
  editDeck: "Sửa bộ thẻ",
} as const;

/** The prompt "Tạo nhanh bằng AI" copies on the Bộ thẻ tab. Edit the text here; nothing else reads it. */
export const FLASHCARD_PROMPT = `Bạn là công cụ soạn thẻ ôn tập. Từ NỘI DUNG ở cuối, hãy tạo bộ flashcard và chỉ trả về MỘT đối tượng JSON hợp lệ. Không viết lời dẫn, không giải thích, không dùng khối mã hay markdown.

KHUÔN:
{"title":"tên ngắn của bộ thẻ","kind":"cards","items":[{"q":"thuật ngữ hoặc câu hỏi","a":"định nghĩa hoặc đáp án","ex":"ghi chú ngắn"}]}

SỐ THẺ: nếu nội dung đã là danh sách thuật ngữ và định nghĩa thì chuyển TẤT CẢ, không giới hạn; nếu là bài học thì tạo 20 thẻ (ít hơn nếu nội dung ít, không bịa thêm).

QUY TẮC:
1. Chỉ dùng thông tin có trong nội dung, không thêm kiến thức bên ngoài. Phần nào nội dung không nói rõ thì bỏ qua.
2. Viết bằng ngôn ngữ của nội dung, giữ nguyên thuật ngữ gốc; nếu cần, ghi nghĩa trong "a" hoặc "ex".
3. Mỗi thẻ chỉ một ý. "q" đủ rõ để hiểu mà không cần xem lại nội dung, không chứa sẵn đáp án.
4. "a" ngắn gọn, 1-2 câu. "ex" ngắn (tối đa 2 câu), nêu ví dụ hoặc chỗ dễ nhầm; có thể bỏ trống nếu không cần.
5. Không trùng ý giữa các thẻ, trải đều các phần của nội dung, ưu tiên ý quan trọng và dễ nhầm.
6. JSON phải hợp lệ: nháy kép, thoát đúng ký tự đặc biệt, không có dấu phẩy thừa.

NỘI DUNG:
<dán nội dung vào đây>`;

/** The prompt it copies on the Trắc nghiệm tab. */
export const QUIZ_PROMPT = `Bạn là công cụ soạn câu hỏi trắc nghiệm. Từ NỘI DUNG ở cuối, hãy tạo bộ trắc nghiệm và chỉ trả về MỘT đối tượng JSON hợp lệ. Không viết lời dẫn, không giải thích, không dùng khối mã hay markdown.

KHUÔN:
{"title":"tên ngắn của bộ trắc nghiệm","kind":"quiz","items":[{"q":"câu hỏi","opts":["lựa chọn 1","lựa chọn 2","lựa chọn 3","lựa chọn 4"],"ans":1,"ex":"giải thích ngắn"}]}

SỐ CÂU: nếu nội dung đã là một đề trắc nghiệm có sẵn thì chuyển TẤT CẢ câu, giữ nguyên câu hỏi và các lựa chọn của đề (không viết lại, không đổi thứ tự lựa chọn, không bỏ câu nào); nếu là bài học thì tạo 20 câu (ít hơn nếu nội dung ít, không bịa thêm).

QUY TẮC:
1. Chỉ dùng thông tin có trong nội dung, không thêm kiến thức bên ngoài.
2. Viết bằng ngôn ngữ của nội dung, giữ nguyên thuật ngữ gốc.
3. Mỗi câu chỉ hỏi một ý, đủ rõ để hiểu mà không cần xem lại nội dung. Không để đáp án đúng nằm sẵn trong câu hỏi. Không trùng ý giữa các câu.
4. Mặc định mỗi câu có ĐÚNG MỘT đáp án đúng và "ans" là số nguyên đếm từ 0 (0 là lựa chọn đầu tiên). Nếu câu hỏi trong nội dung yêu cầu chọn 2 hoặc nhiều đáp án (ví dụ "Choose two", "Select all that apply", "Chọn 2 đáp án") thì thêm "multi":true và "ans" là MẢNG vị trí các đáp án đúng, tăng dần, không trùng. Ví dụ: {"q":"Chọn 2 đáp án: … (Chọn 2 đáp án)","multi":true,"opts":["a","b","c","d"],"ans":[0,2],"ex":"…"}. Chỉ làm vậy khi câu hỏi yêu cầu; không tự biến câu một đáp án thành nhiều đáp án.
5. "opts": khi tự tạo câu từ bài học thì đúng 4 chuỗi; khi chuyển đề có sẵn thì đúng các lựa chọn của đề (2 đến 6 chuỗi). Câu đúng/sai thì 2 chuỗi: ["Đúng","Sai"]. Không đánh nhãn trong "opts" (không "A.", "B)", "1."). Không dùng "tất cả các đáp án trên" hay "không đáp án nào đúng".
6. Khi tự tạo câu: ba đáp án sai phải hợp lý, cùng loại và độ dài gần với đáp án đúng, lấy từ các khái niệm dễ nhầm có trong nội dung.
7. Khi tự tạo câu: phân bố vị trí đáp án đúng ngẫu nhiên, không dồn vào một vị trí. Luôn tự kiểm tra lại "ans" của từng câu trước khi trả lời.
8. "ex" luôn có, tối đa 2 câu, nói vì sao đáp án đúng và chỗ dễ nhầm (đề có sẵn mà không có lời giải thì tự viết một câu ngắn).
9. Nếu câu hỏi có kèm bảng, hình vẽ hoặc sơ đồ mà bạn không chép hết được bằng chữ, vẫn viết phần chữ của câu hỏi và thêm "img":true vào câu đó (tôi sẽ tự thêm hình vào sau). Câu chỉ có chữ thì không thêm "img".
10. JSON phải hợp lệ: nháy kép, thoát đúng ký tự đặc biệt, không có dấu phẩy thừa.

NỘI DUNG:
<dán nội dung vào đây>`;

export const IMPORT_COPY = {
  title: "Nhập từ văn bản hoặc tệp",
  paste: "Dán dữ liệu của bạn vào đây",
  placeholder: "Dán nội dung từ AI (JSON) hoặc mỗi dòng một thẻ: thuật ngữ, Tab, định nghĩa",
  placeholderQuiz: 'Dán JSON từ AI vào đây, ví dụ:\n{"title":"Design Pattern","kind":"quiz","items":[{"q":"Singleton đảm bảo điều gì?","opts":["A","B","C","D"],"ans":1,"ex":"Giải thích ngắn"}]}',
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
  previewList: "Các mục sẽ được thêm",
  /** In the preview: a question marked "img": true, and how many there are. */
  needsImage: "cần hình",
  needsImages: (n: number) => `${n} câu có bảng hoặc hình: sau khi thêm vào bộ, mở từng câu để thêm hình.`,
  skipped: (n: number) => `Bỏ qua ${n} dòng không dùng được (thiếu định nghĩa, hoặc câu trắc nghiệm không có đáp án đúng).`,
  truncated: (max: number) => `Chỉ nhập ${max} mục đầu.`,
  repeated: (n: number) => `${n} mục trùng lặp (cùng thuật ngữ và cùng định nghĩa).`,
  dropRepeated: "Bỏ các mục trùng, giữ mục đầu tiên",
  nothing: "Chưa có mục nào để nhập.",
  apply: (n: number, quiz: boolean) => `Thêm ${n} ${quiz ? "câu hỏi" : "thẻ"}`,
  back: "Quay lại",
  quizJsonOnly: "Tab Trắc nghiệm chỉ nhận JSON. Hãy bấm “Tạo nhanh bằng AI”, gửi lời nhắc cho chatbot rồi dán kết quả vào đây.",
  problemsTitle: (n: number) => `Dữ liệu có ${n} lỗi, hãy sửa rồi dán lại:`,
  problemsMore: (n: number) => `và ${n} lỗi nữa.`,
  kindAsk: (data: string, tab: string) => `Dữ liệu này là ${data}, còn bạn đang ở tab ${tab}. Chuyển sang tab ${data} và thêm vào đó?`,
  kindSwitch: (data: string, n: number) => `Chuyển sang tab ${data} và thêm ${n} mục`,
  wrongKind: (deck: string, data: string) => `Bộ thẻ này là ${deck}, còn dữ liệu là ${data}. Hãy nhập vào một bộ thẻ cùng loại.`,
  copyPrompt: "Tạo nhanh bằng AI",
  copyTip: "Sao chép lời nhắc mẫu",
  copyHelp: "Sao chép lời nhắc, gửi cho ChatGPT hoặc Claude cùng nội dung bài học, rồi dán kết quả vào ô bên dưới.",
  copied: "Đã sao chép! Dán vào chatbot cùng nội dung bài học của bạn.",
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
  /** The line of keys between the buttons of the footer (not on a small screen, which has no keyboard): what the keys do on this question now. Choosing an answer comes first (it is what is done most), then going back, then the key that goes on, as the footer has the back button on the left and the ones that go on on the right. */
  keys: (state: { answered: boolean; last: boolean; options: number; first: boolean }) => {
    const back = state.first ? [] : ["← câu trước"];
    return (state.answered ? [...back, `Enter hoặc → ${state.last ? "xem kết quả" : "sang câu tiếp"}`] : [`1–${Math.min(9, state.options)} chọn đáp án`, ...back, "→ bỏ qua câu này"]).join(" · ");
  },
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
  /** The round button in the header of a round, and its three items. */
  restartMenu: "Bắt đầu lại",
  again: "Học lại lượt này từ đầu",
  againHint: (n: number) => `Đủ ${n} thẻ, xáo thứ tự. Lịch ôn đã chấm được giữ nguyên.`,
  unsure: "Chỉ học các thẻ chưa thuộc",
  unsureHint: (n: number) => `${n} thẻ Quên hoặc Khó.`,
  reset: "Đặt lại tiến độ cả bộ…",
  resetHint: "Mọi thẻ trở về thẻ mới.",
  /** The grades: what the group is called, what stands under a grade, and the bubble shown over one (what it means and its key). */
  gradeGroup: "Bạn nhớ được mức nào",
  graded: (label: string) => `Đã chấm: ${label}`,
  laterInRound: "Cuối lượt này",
  keep: "Giữ lịch",
  tip: (hint: string, key: string) => `${hint} · phím ${key}`,
  /** Why Khó, Nhớ and Dễ all say the same day for a card forgotten today. */
  forgotToday: "Thẻ đã quên hôm nay nên sẽ ôn lại ngày mai.",
  flipHint: "Bấm vào thẻ hoặc nhấn Space để lật. Dùng ← → để chuyển thẻ.",
  undo: "Hoàn tác lần chấm trước",
  undoKey: "(Z)",
  /** The header of a round, and its end. */
  place: (at: number, total: number, remembered: number, forgotten: number) => `Thẻ ${at}/${total} · ${remembered} nhớ · ${forgotten} quên`,
  barLabel: "Tiến độ phiên học",
  barText: (remembered: number, forgotten: number, total: number) => `${remembered} nhớ, ${forgotten} quên, trên ${total} thẻ`,
  endTitle: (first: number, seen: number) => `Nhớ ngay lần đầu ${first}/${seen} thẻ`,
  endNone: "Bạn chưa chấm thẻ nào",
  endSkipped: (n: number) => `${n} thẻ chưa chấm`,
  attention: "Thẻ cần chú ý",
  more: (n: number) => `và ${n} thẻ nữa`,
  due: (days: number) => (days <= 0 ? "ôn lại hôm nay" : days === 1 ? "ôn lại ngày mai" : `ôn lại sau ${days} ngày`),
  weak: (n: number) => `Luyện lại ${n} thẻ yếu`,
  fromStart: "Học lại từ đầu",
  close: "Xong",
} as const;

/** "Đặt lại tiến độ": from the menu of a round of flashcards and from the "⋯" menu of a deck (components/learn/reset-deck-dialog.tsx). */
export const RESET_COPY = {
  action: "Đặt lại tiến độ…",
  title: "Đặt lại tiến độ cả bộ?",
  body: (n: number, kind: DeckKind) => {
    const item = kind === "quiz" ? "câu" : "thẻ";
    return `Lịch ôn của ${n} ${item} sẽ bị xóa và mọi ${item} trở về ${item} mới. Nội dung ${item} và số liệu ở tab Tiến độ được giữ nguyên. Không hoàn tác được.`;
  },
  cancel: "Hủy",
  confirm: "Đặt lại",
} as const;

/** "Gộp đề" (tab Bộ thẻ): pick several decks of one kind and make one new deck of them with the repeated questions left out (lib/deck-merge.ts). */
export const MERGE_COPY = {
  button: "Gộp đề",
  done: "Xong",
  hint: "Chọn các đề muốn gộp (cùng loại), rồi bấm “Gộp thành đề mới”.",
  kindNote: (kind: "cards" | "quiz") => `Đang chọn đề ${kind === "quiz" ? "trắc nghiệm" : "flashcard"}: chỉ gộp được các đề cùng loại, đề khác loại bị mờ.`,
  pick: (title: string) => `Chọn ${title}`,
  otherKind: "Khác loại với các đề đã chọn",
  picked: (decks: number, items: number, quiz: boolean) => `Đã chọn ${decks} đề · ${items} ${quiz ? "câu" : "thẻ"}`,
  needTwo: "Chọn ít nhất 2 đề.",
  go: "Gộp thành đề mới",
  cancel: "Hủy",
  // the window
  title: "Gộp thành đề mới",
  name: "Tên đề mới",
  nameMissing: "Hãy đặt tên cho đề mới.",
  subject: "Môn",
  summary: (total: number, kept: number, repeats: number, word: string) => `${total} ${word} → ${kept} ${word} sau khi bỏ trùng · ${repeats} ${word} trùng`,
  noRepeats: (total: number, word: string) => `${total} ${word}, không có ${word} trùng.`,
  seeDropped: (n: number, word: string) => `Xem ${n} ${word} bị bỏ`,
  sameAs: (title: string) => `trùng với câu trong “${title}”`,
  suspectDropped: (title: string) => `nghi trùng với câu trong “${title}”`,
  from: (title: string) => `Ở “${title}”`,
  suspects: (n: number) => `${n} câu nghi trùng: cùng câu hỏi nhưng khác đáp án hoặc khác đáp án đúng. Mặc định giữ cả hai, bạn nên xem lại.`,
  seeSuspects: (n: number) => `Xem ${n} câu nghi trùng`,
  suspectIn: (a: string, b: string) => `Có trong “${a}” và “${b}”`,
  dropSuspects: "Bỏ luôn các câu nghi trùng",
  tooMany: (n: number, max: number, word: string) => `Gộp ra ${n} ${word}, vượt giới hạn ${max} ${word} một đề. Hãy bỏ bớt một đề rồi gộp lại.`,
  fresh: "Đề mới học từ đầu (đến hạn hôm nay). Các đề gốc giữ nguyên.",
  create: "Tạo đề mới",
  created: (title: string, decks: number, items: number, word: string) => `Đã gộp ${decks} đề thành “${title}” (${items} ${word}).`,
} as const;
