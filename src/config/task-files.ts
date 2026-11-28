/** Files attached to a task in Kế hoạch: what the file picker offers and the limits (the server checks them again). */
export const TASK_FILE_ACCEPT = ".pdf,.docx,.pptx,.xlsx,.txt,.png,.jpg,.jpeg,.webp";
export const TASK_FILE_MAX_BYTES = 20 * 1024 * 1024;
/** The most files one task holds. */
export const TASK_FILES_MAX = 10;

export const TASK_FILE_COPY = {
  title: "Tệp đính kèm",
  add: "Thêm tệp",
  pick: "Chọn tệp để đính kèm",
  hint: `Kéo thả tệp vào đây hoặc bấm “Thêm tệp”. PDF, Word, PowerPoint, Excel, TXT hoặc ảnh, tối đa 20 MB một tệp, ${TASK_FILES_MAX} tệp mỗi lần đính kèm.`,
  drop: "Thả tệp để đính kèm",
  signIn: "Đăng nhập để đính kèm tệp.",
  loading: "Đang tải danh sách tệp…",
  loadError: "Chưa tải được danh sách tệp.",
  sending: (name: string) => `Đang tải lên ${name}…`,
  added: (name: string) => `Đã đính kèm ${name}`,
  tooBig: (name: string) => `“${name}” lớn hơn 20 MB.`,
  full: (what: string) => `Mỗi ${what} chỉ đính kèm được tối đa ${TASK_FILES_MAX} tệp.`,
  open: (name: string) => `Mở ${name}`,
  remove: (name: string) => `Xóa tệp ${name}`,
  confirmRemove: "Xóa tệp?",
  removed: (name: string) => `Đã xóa tệp ${name}`,
  failed: "Không đính kèm được tệp. Hãy thử lại.",
} as const;
