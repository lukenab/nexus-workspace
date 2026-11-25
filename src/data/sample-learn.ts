import { START_EASE } from "@/config/learn";
import type { Deck, DeckKind, LearnDoc, LearnItem, ReviewLog } from "@/types/learn";

/** Sample study material for the preview: a few decks, some documents and a week of history. */

type Raw = Pick<LearnItem, "q" | "a" | "opts" | "ans" | "ex">;

const card = (q: string, a: string): Raw => ({ q, a });

/** A quiz item: the right answer is put among the wrong ones at a position that rotates with `rot`. */
const quiz = (q: string, correct: string, wrongs: string[], ex: string, rot: number): Raw => {
  const all = [correct, ...wrongs];
  const r = rot % all.length;
  const opts = [...all.slice(r), ...all.slice(0, r)];
  return { q, a: correct, opts, ans: opts.indexOf(correct), ex };
};

const OFFSETS = [0, 0, 3, 5, -1, 6];
const INTERVALS = [1, 2, 4, 7, 1, 9];

function deck(id: string, subject: string, title: string, kind: DeckKind, items: Raw[], today: number, lastAt: number): Deck {
  return {
    id,
    subject,
    title,
    kind,
    lastAt,
    items: items.map((it, i) => ({
      ...it,
      id: `${id}-${i}`,
      ease: START_EASE,
      ivl: INTERVALS[(i + id.length) % 6],
      dueDay: today + OFFSETS[(i + id.length) % 6],
    })),
  };
}

export function seedDecks(today: number, now: number): Deck[] {
  const day = 86_400_000;
  return [
    deck(
      "dp",
      "SWD392",
      "Design Pattern",
      "quiz",
      [
        quiz("Pattern nào đảm bảo một lớp chỉ có duy nhất một thể hiện?", "Singleton", ["Factory Method", "Observer", "Adapter"], "Singleton giới hạn lớp chỉ có một instance và cung cấp một điểm truy cập chung.", 1),
        quiz("Repository pattern thường dùng để làm gì?", "Tách logic truy cập dữ liệu khỏi nghiệp vụ", ["Vẽ giao diện người dùng", "Gửi email thông báo", "Mã hóa mật khẩu"], "Repository che giấu cách lưu trữ dữ liệu, tầng nghiệp vụ chỉ làm việc với một giao diện thống nhất.", 0),
        quiz("Strategy pattern cho phép điều gì?", "Đổi thuật toán lúc chạy mà không sửa nơi dùng", ["Tạo đối tượng từ một chuỗi", "Gom nhiều lớp thành cấu trúc cây", "Lưu trạng thái để hoàn tác"], "Mỗi thuật toán là một lớp riêng cùng giao diện, có thể hoán đổi khi chạy.", 2),
        quiz("Observer pattern phù hợp khi nào?", "Nhiều đối tượng cần được báo khi một đối tượng đổi trạng thái", ["Cần tạo đối tượng phức tạp từng bước", "Cần bọc giao diện không tương thích", "Cần chia sẻ trạng thái chung"], "Subject giữ danh sách observer và thông báo cho họ mỗi khi trạng thái thay đổi.", 3),
        quiz("Factory Method giải quyết vấn đề gì?", "Giao việc khởi tạo cho lớp con thay vì dùng new trực tiếp", ["Ngăn tạo nhiều instance", "Thêm tính năng cho đối tượng lúc chạy", "Duyệt tuần tự các phần tử"], "Nơi dùng chỉ phụ thuộc giao diện, lớp con quyết định tạo đối tượng cụ thể nào.", 1),
      ],
      today,
      now - day,
    ),
    deck(
      "sc",
      "SWD392",
      "Scrum cơ bản",
      "cards",
      [
        card("Sprint là gì?", "Khoảng thời gian cố định (thường 1 đến 4 tuần) để hoàn thành một phần việc có thể bàn giao."),
        card("Ba vai trò trong Scrum?", "Product Owner, Scrum Master và Development Team."),
        card("Product Backlog là gì?", "Danh sách có thứ tự ưu tiên mọi thứ sản phẩm cần, do Product Owner quản lý."),
        card("Daily Scrum kéo dài tối đa bao lâu?", "15 phút."),
        card("Sprint Retrospective dùng để làm gì?", "Nhóm nhìn lại cách làm việc và chọn cải tiến cho sprint sau."),
      ],
      today,
      now - 2 * day,
    ),
    deck(
      "rn",
      "MMA301",
      "React Native cơ bản",
      "quiz",
      [
        quiz("Component nào hiển thị danh sách dài hiệu quả nhất?", "FlatList", ["ScrollView lồng nhau", "View", "Text"], "FlatList chỉ render các phần tử đang nằm trong vùng nhìn thấy nên tiết kiệm bộ nhớ.", 0),
        quiz("Hook nào giữ state trong function component?", "useState", ["useRef", "useMemo", "useId"], "useState trả về cặp giá trị hiện tại và hàm cập nhật; đổi state sẽ render lại component.", 2),
        quiz("Component nào dùng để nhập văn bản?", "TextInput", ["Text", "Input", "Field"], "TextInput là component nhập liệu có sẵn của React Native.", 1),
        quiz("useEffect với mảng phụ thuộc rỗng [] chạy khi nào?", "Một lần sau lần render đầu tiên", ["Sau mỗi lần render", "Chỉ khi component bị gỡ", "Không bao giờ"], "Mảng rỗng nghĩa là không phụ thuộc giá trị nào, nên effect chỉ chạy lúc mount.", 3),
      ],
      today,
      now - 3 * day,
    ),
    deck(
      "ex",
      "SDN302",
      "Express và MongoDB",
      "cards",
      [
        card("Middleware trong Express là gì?", "Hàm nhận (req, res, next) chạy trước route handler, dùng cho việc chung như xác thực hay ghi log."),
        card("Mongoose Schema dùng để làm gì?", "Định nghĩa cấu trúc, kiểu dữ liệu và ràng buộc của document trong collection."),
        card("Khác biệt giữa PUT và PATCH?", "PUT thay toàn bộ tài nguyên, PATCH chỉ cập nhật một phần."),
        card("JWT gồm những phần nào?", "Header, Payload và Signature."),
      ],
      today,
      now - 5 * day,
    ),
    deck(
      "vo",
      "Tiếng Anh",
      "IELTS Vocabulary: Environment",
      "cards",
      [
        card("mitigate", "giảm nhẹ, làm dịu mức độ nghiêm trọng"),
        card("sustainable", "bền vững, có thể duy trì lâu dài"),
        card("emission", "sự thải ra, khí thải"),
        card("deplete", "làm cạn kiệt"),
        card("renewable", "có thể tái tạo"),
        card("biodiversity", "đa dạng sinh học"),
      ],
      today,
      now - 4 * day,
    ),
    deck(
      "gr",
      "Tiếng Anh",
      "Grammar: Conditionals",
      "quiz",
      [
        quiz("If I ___ more time, I would learn another language.", "had", ["have", "will have", "would have"], "Điều kiện loại 2: If + quá khứ đơn, would + V.", 2),
        quiz("If it rains tomorrow, we ___ at home.", "will stay", ["would stay", "stayed", "had stayed"], "Điều kiện loại 1: If + hiện tại đơn, will + V.", 1),
        quiz("If she ___ harder, she would have passed the exam.", "had studied", ["studied", "has studied", "would study"], "Điều kiện loại 3: If + had + V3, would have + V3.", 3),
        quiz("Water ___ when it reaches 100°C.", "boils", ["boiled", "will boil", "would boil"], "Điều kiện loại 0 dùng cho sự thật hiển nhiên: hiện tại đơn ở cả hai vế.", 0),
      ],
      today,
      0,
    ),
  ];
}

export function seedDocs(now: number): LearnDoc[] {
  const day = 86_400_000;
  const doc = (id: string, name: string, subject: string, ext: string, daysAgo: number): LearnDoc => ({ id, name, subject, ext, addedAt: now - daysAgo * day });
  return [
    doc("f5", "Assignment 5 SDN302.docx", "SDN302", "DOCX", 0),
    doc("f1", "Slide Design Pattern.pptx", "SWD392", "PPTX", 1),
    doc("f4", "Ảnh bảng buổi 5.jpg", "SDN302", "ẢNH", 2),
    doc("f2", "Đề cương SWD392.pdf", "SWD392", "PDF", 3),
    doc("f7", "Báo cáo CP3 EXE101.docx", "EXE101", "DOCX", 4),
    doc("f3", "React Native cheat sheet.pdf", "MMA301", "PDF", 7),
    doc("f6", "IELTS Cambridge 18 Test 2.pdf", "Tiếng Anh", "PDF", 8),
  ];
}

const SEED_SUBJECTS = ["SWD392", "MMA301", "SDN302", "Tiếng Anh", "EXE101"];
/** Items reviewed on each of the last 7 days (oldest first). */
const SEED_WEEK = [12, 9, 0, 15, 11, 6, 0];

/** About three out of four answers right, spread over the subjects. */
export function seedLog(today: number): ReviewLog {
  const log: ReviewLog = {};
  SEED_WEEK.forEach((n, i) => {
    if (n === 0) return;
    const day: Record<string, { n: number; right: number }> = {};
    for (let k = 0; k < n; k++) {
      const subject = SEED_SUBJECTS[(k + i) % SEED_SUBJECTS.length];
      const t = day[subject] ?? { n: 0, right: 0 };
      t.n += 1;
      if ((k * 7 + i) % 4 !== 0) t.right += 1;
      day[subject] = t;
    }
    log[String(today - (SEED_WEEK.length - 1) + i)] = day;
  });
  return log;
}
