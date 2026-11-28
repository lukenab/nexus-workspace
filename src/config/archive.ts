import type { ArchiveType } from "@/lib/archive";

export const ARCHIVE_TABS: { id: "all" | ArchiveType; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "task", label: "Việc" },
  { id: "note", label: "Ghi chú" },
  { id: "habit", label: "Thói quen" },
  { id: "deck", label: "Bộ thẻ" },
];

/** Colors and 24px icon paths of the four kinds (the icon tile of a row). */
export const ARCHIVE_TYPES: Record<ArchiveType, { label: string; color: string; icon: string }> = {
  task: {
    label: "Việc",
    color: "#3a73b8",
    icon: "M8 3v3M16 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM9 14l2 2 4-4",
  },
  note: { label: "Ghi chú", color: "#4aa39a", icon: "M6 3h9l4 4v13a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M8 13h8M8 17h5" },
  habit: {
    label: "Thói quen",
    color: "#c96fa8",
    icon: "M12 3c1 3 4 4.5 4 8.5a4 4 0 11-8 0c0-1.7.7-2.8 1.5-3.8.3 1.2 1 1.8 1.7 2C11.2 8 11 5.5 12 3z",
  },
  deck: { label: "Bộ thẻ", color: "#b87a12", icon: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13" },
};

/** How long "Hoàn tác" stays after archiving or deleting, and how long the server keeps the undo possible (it must be longer). */
export const ARCHIVE_UNDO_MS = 5500;
export const ARCHIVE_UNDO_GRACE_MS = 10_000;
/** A permanently deleted item is wiped for good after this long. */
export const ARCHIVE_PURGE_AFTER_MS = 24 * 60 * 60 * 1000;
/** Rows shown before "Hiện thêm". */
export const ARCHIVE_PAGE_SIZE = 50;

export const ARCHIVE_COPY = {
  panel: "Lưu trữ",
  tabs: "Loại mục đã lưu trữ",
  search: "Tìm trong lưu trữ",
  empty: "Chưa có mục nào được lưu trữ.",
  noMatch: "Không có mục nào khớp.",
  emptyTab: "Không có mục nào trong nhóm này.",
  loading: "Đang tải…",
  restore: "Khôi phục",
  remove: "Xóa",
  cancel: "Hủy",
  removeForever: "Xóa vĩnh viễn",
  more: "Hiện thêm",
  count: (n: number) => `${n} mục`,
  untitled: { task: "Việc chưa đặt tên", note: "Ghi chú chưa đặt tên", habit: "Thói quen chưa đặt tên", deck: "Bộ thẻ chưa đặt tên" } as Record<ArchiveType, string>,
  archived: (title: string) => `Đã lưu trữ “${title}”`,
  restored: (title: string) => `Đã khôi phục “${title}”`,
  deleted: (title: string) => `Đã xóa vĩnh viễn “${title}”`,
  /** The delete button of a page: it can be undone for a few seconds, so it does not say "vĩnh viễn". */
  removed: (title: string) => `Đã xóa “${title}”`,
  archivedMany: (n: number) => `Đã lưu trữ ${n} việc`,
  removedMany: (n: number) => `Đã xóa ${n} việc`,
  undo: "Hoàn tác",
  action: "Lưu trữ",
} as const;
