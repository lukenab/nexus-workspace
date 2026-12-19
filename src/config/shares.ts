import { NOTE_ICONS } from "@/config/notes";

/** Sending a deck or a note to another person and receiving one (everybody does both): the dialog, the bell section, the list of blocked people, and what they say. */
/** The little picture of a deck (a book) and of a note (a page). */
export const SHARE_ICONS = { deck: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13", note: NOTE_ICONS.doc } as const;

/** How many people one send can go to: enough for a class, too few to send to everybody by a slip of the finger on "Chọn tất cả". */
export const MAX_SEND_AT_ONCE = 20;
/** How many notes one send can carry (the server takes the same number: MAX_BATCH_SOURCES of db/repos/shares.ts). */
export const MAX_NOTES_AT_ONCE = 10;

/** The day, as "02/12", that the mark "Đã gửi" shows. */
export const dayMonth = (iso: string): string => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
};

/** Picking notes in the list of notes to send, the button in the editor, and the menu of a row. */
export const NOTE_SEND_COPY = {
  choose: "Chọn",
  cancel: "Hủy",
  hint: (max: number) => `Chọn các ghi chú muốn gửi (tối đa ${max}).`,
  picked: (n: number) => `Đã chọn ${n} ghi chú`,
  none: "Chưa chọn ghi chú nào",
  max: (max: number) => `Mỗi lần gửi tối đa ${max} ghi chú.`,
  send: "Gửi cho người dùng",
  /** The button at the top of an open note. */
  button: "Gửi",
  pick: (title: string) => `Chọn “${title || "Chưa đặt tên"}”`,
  rowActions: (title: string) => `Thêm hành động cho “${title || "Chưa đặt tên"}”`,
} as const;

export const SHARE_COPY = {
  action: "Gửi cho người dùng",
  title: "Gửi cho người dùng",
  kinds: { deck: "Bộ thẻ", note: "Ghi chú" },
  what: (kind: "deck" | "note", title: string, count: number) => (kind === "deck" ? `Bộ thẻ “${title || "Chưa đặt tên"}” · ${count} mục` : `Ghi chú “${title || "Chưa đặt tên"}”`),
  search: "Tìm theo tên hoặc email",
  /** For somebody who does not see everybody: the box takes an address, and the people they sent to before are listed under it. */
  searchEmail: "Nhập email người nhận",
  find: (email: string) => `Tìm tài khoản “${email}”`,
  finding: "Đang tìm…",
  notFound: "Không tìm thấy tài khoản với email này.",
  lookupLimit: "Bạn đã tìm khá nhiều lần. Hãy thử lại sau.",
  noContacts: "Nhập email của người bạn muốn gửi. Những người bạn đã gửi sẽ hiện ở đây cho lần sau.",
  hintOthers: "Người nhận thấy trong chuông thông báo và tự chọn có thêm vào dữ liệu của họ hay không. Họ nhận một bản sao; bản gốc của bạn không đổi. Họ có thể chặn nếu không muốn nhận từ bạn.",
  waiting: "Người này đang có quá nhiều mục bạn gửi chưa trả lời. Hãy đợi họ xem trước khi gửi thêm.",
  picked: (n: number, max: number) => `Đã chọn ${n}/${max} người`,
  pickAll: "Chọn tất cả",
  pickNone: "Bỏ chọn",
  /** Shown instead of "Chọn tất cả" once somebody already got it: ticks only the people who have not (a person who has it, answered or not, stays unticked; tick them by hand to send again). */
  pickUnsent: (n: number) => `Chọn ${n} người chưa nhận`,
  full: (max: number) => `Mỗi lần gửi tối đa ${max} người.`,
  /** What became of an earlier send of this deck or note to somebody, shown beside their name with the day it was sent. */
  state: { pending: "Đang chờ", accepted: "Đã thêm", declined: "Đã bỏ qua" },
  sentMany: (title: string, n: number) => `Đã gửi “${title || "Chưa đặt tên"}” cho ${n} người.`,
  sendMany: (n: number) => `Gửi cho ${n} người`,
  partial: (done: number, failed: string[]) => `${done > 0 ? `Đã gửi cho ${done} người. ` : ""}Chưa gửi được cho: ${failed.join(", ")}. Bấm gửi để thử lại những người này.`,
  noPeople: "Chưa có người dùng nào khác để gửi.",
  noMatch: "Không có ai khớp.",
  loading: "Đang tải danh sách…",
  loadFailed: "Chưa tải được danh sách người dùng. Hãy thử lại.",
  hint: "Người nhận thấy trong chuông thông báo và tự chọn có thêm vào dữ liệu của họ hay không. Họ nhận một bản sao; bản gốc của bạn không đổi.",
  send: "Gửi",
  sending: "Đang gửi…",
  cancel: "Hủy",
  sent: (title: string, to: string) => `Đã gửi “${title || "Chưa đặt tên"}” cho ${to}.`,
  notSynced: "Chưa gửi được: mục này chưa được lưu lên máy chủ, hoặc người nhận không nhận được từ bạn. Hãy đợi vài giây rồi thử lại.",
  failed: "Chưa gửi được. Hãy thử lại.",
  anonymous: "Người dùng chưa đặt tên",
  // the bell
  section: "Được gửi cho bạn",
  from: (name: string) => `Từ ${name || "một người dùng"}`,
  accept: "Thêm vào của tôi",
  decline: "Bỏ qua",
  /** `where` is the name of the category a note went into. */
  accepted: (kind: "deck" | "note", title: string, where = "Hộp thư") => (kind === "deck" ? `Đã thêm bộ thẻ “${title}” vào Học tập.` : `Đã thêm ghi chú “${title}” vào ${where === "Hộp thư" ? "Hộp thư" : `mục ${where}`}.`),
  /** The choice of where a note goes, in the bell, before "Thêm vào của tôi". */
  intoLabel: "Thêm vào mục",
  // several notes at once
  whatMany: (n: number) => `${n} ghi chú`,
  sendBatch: (notes: number, people: number) => `Gửi ${notes} ghi chú cho ${people} người`,
  sentBatch: (notes: number, people: number) => `Đã gửi ${notes} ghi chú cho ${people} người.`,
  partialBatch: (sent: number, failed: string[]) => `${sent > 0 ? `Đã gửi ${sent} lượt. ` : ""}Chưa gửi được cho: ${failed.join(", ")}. Bấm gửi để thử lại những người này.`,
  someNotesGone: "Có ghi chú chưa được lưu lên máy chủ hoặc đã bị xóa. Hãy đợi vài giây rồi gửi lại.",
  /** What does not go with a note: its attached files (the text, code, checklists and tables do). */
  filesOne: "Tệp đính kèm của ghi chú này sẽ không được gửi kèm: người nhận chỉ nhận phần chữ.",
  filesMany: (withFiles: number, total: number) => `${withFiles} trong ${total} ghi chú có tệp đính kèm. Tệp sẽ không được gửi kèm: người nhận chỉ nhận phần chữ.`,
  open: "Mở",
  declined: "Đã bỏ qua.",
  /** "Chặn người gửi" under a thing waiting in the bell: nothing more from that person, and what they still have waiting is turned down. */
  block: "Chặn người gửi",
  blockTip: "Không nhận thêm gì từ người này. Họ không biết là bạn đã chặn.",
  blocked: (name: string) => `Đã chặn ${name || "người gửi"}.`,
  unblockUndo: "Bỏ chặn",
  // the list of blocked people in Cài đặt
  blockedTitle: "Người đã chặn",
  blockedText: "Những người này không gửi được gì cho bạn. Bỏ chặn để họ gửi lại.",
  unblock: "Bỏ chặn",
  unblockLabel: (name: string) => `Bỏ chặn ${name || "người này"}`,
  unblocked: (name: string) => `Đã bỏ chặn ${name || "người này"}.`,
  answerFailed: "Chưa trả lời được. Hãy thử lại.",
  gone: "Mục này không còn nữa.",
} as const;
