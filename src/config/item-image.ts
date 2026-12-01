/** The picture of a question: what may be sent (the browser makes a WebP, or a JPEG where it cannot) and the words the screens use. */
export const ITEM_IMAGE_TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };
/** The biggest file the server takes (2 MB); the browser shrinks a picture to fit. */
export const ITEM_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
/** The longest side of a picture after it is shrunk, in pixels: a table of a few columns is still easy to read. */
export const ITEM_IMAGE_MAX_SIDE = 1600;
/** What the file picker offers. */
export const ITEM_IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/bmp";

export const IMAGE_COPY = {
  add: "Thêm hình",
  addHint: "Dán hình (Ctrl+V), kéo thả hoặc chọn tệp. Dùng cho câu có bảng hoặc sơ đồ.",
  replace: "Đổi hình",
  remove: "Bỏ hình",
  uploading: "Đang tải hình lên…",
  alt: "Hình của câu hỏi",
  zoomIn: "Phóng to hình",
  zoomOut: "Thu nhỏ hình",
  needs: "Câu này cần hình (bảng hoặc sơ đồ từ đề gốc).",
  unreadable: "Không đọc được hình này. Hãy thử một tệp PNG, JPG hoặc WEBP khác.",
  tooBig: "Hình quá lớn, ngay cả sau khi thu nhỏ. Hãy cắt bớt phần thừa rồi thử lại.",
  needsAccount: "Thêm hình cần đăng nhập và kết nối với máy chủ.",
  loadFailed: "Không tải được hình.",
  removed: "Đã bỏ hình khỏi câu hỏi.",
  notImage: "Tệp này không phải hình.",
} as const;
