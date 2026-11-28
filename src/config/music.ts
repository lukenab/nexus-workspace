import type { MusicPlaylist, MusicTrack } from "@/lib/music/player";

/** Scopes for the Web Playback SDK flow (checked against Spotify docs, Nov 2026). */
export const SPOTIFY_SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-playback-state",
  "user-modify-playback-state",
  "playlist-read-private",
];
/** Spotify Connect device name. */
export const SPOTIFY_PLAYER_NAME = "Nexus";

/** Preview-only data used by the mock player when no Spotify account is connected. */
export const MOCK_TRACKS: MusicTrack[] = [
  { title: "Mưa trên phố cổ", artist: "Lo-fi Sài Gòn", durationMs: 184_000, cover: { kind: "gradient", from: "#1f6f78", to: "#9fd0c9" } },
  { title: "Bến cảng lúc sáu giờ", artist: "Chill Beats", durationMs: 203_000, cover: { kind: "gradient", from: "#3c4f86", to: "#c9a3f0" } },
  { title: "Đèn đường", artist: "Night Study", durationMs: 176_000, cover: { kind: "gradient", from: "#2b2f3a", to: "#e0a02f" } },
  { title: "Gió sông", artist: "Piano Mộc", durationMs: 221_000, cover: { kind: "gradient", from: "#2f6b3a", to: "#dcefd9" } },
];
export const MOCK_PLAYLISTS: MusicPlaylist[] = [
  { id: "mock-0", name: "Tập trung sâu", total: 4 },
  { id: "mock-1", name: "Lo-fi học bài", total: 4 },
  { id: "mock-2", name: "Piano nhẹ", total: 4 },
  { id: "mock-3", name: "Nhạc không lời", total: 4 },
];

export const MUSIC_MESSAGES = {
  mockConnected: "Bản xem trước: mô phỏng đã kết nối Spotify.",
  needPremium: "Cần Spotify Premium để phát trong Nexus",
  network: "Mất kết nối tới Spotify. Thử lại sau nhé.",
  expired: "Phiên Spotify đã hết hạn. Kết nối lại để tiếp tục.",
  unsupported: "Trình duyệt này chưa phát được Spotify (cần hỗ trợ nội dung có bản quyền).",
  playback: "Spotify không phát được bài này. Thử bài hoặc playlist khác nhé.",
  autoplay: "Trình duyệt chặn tự phát. Bấm Phát để tiếp tục.",
  rateLimited: "Spotify đang bận, thử lại sau ít phút.",
  noDevice: "Chưa thấy thiết bị Nexus trên Spotify. Đợi vài giây rồi thử lại.",
  connected: "Đã kết nối Spotify.",
  denied: "Bạn đã hủy kết nối Spotify.",
  connectFailed: "Không kết nối được Spotify. Thử lại nhé.",
  unconfigured: "Spotify chưa được cấu hình trên máy chủ.",
  forbidden: "Tài khoản này chưa được cấp quyền dùng Spotify.",
  notAllowedHint: "Chủ Nexus chưa mở Spotify cho tài khoản này. Hãy nhờ họ cấp quyền, rồi tải lại trang.",
  queueForbidden: "Spotify chỉ cho xem danh sách bài của playlist do bạn tạo hoặc cộng tác. Bạn vẫn có thể bấm Phát playlist này.",
  queueFailed: "Không tải được danh sách bài. Thử lại sau nhé.",
  idle: "Chọn một playlist hoặc bấm Phát để nghe trên Nexus.",
} as const;

export const MUSIC_ICONS = {
  note: "M9 18V6l10-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z",
  prev: "M19 20L9 12l10-8zM5 19V5",
  next: "M5 4l10 8-10 8zM19 5v14",
  chevron: "M6 9l6 6 6-6",
  library: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  back: "M15 18l-6-6 6-6",
  search: "M21 21l-4.3-4.3M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z",
  bars: "M6 20V10M12 20V4M18 20v-8",
  volume: "M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z",
} as const;
