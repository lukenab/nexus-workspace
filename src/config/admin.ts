/** Words of the admin page (Quản trị): only the owner of the project sees it. */
export const ADMIN_COPY = {
  title: "Quản trị",
  subtitle: "Số liệu, người dùng và góp ý",
  tabsLabel: "Mục quản trị",
  tabs: { dashboard: "Dashboard", users: "Người dùng", feedback: "Góp ý" },
  forbidden: "Chỉ chủ dự án mới xem được trang này.",
  loadError: "Chưa tải được dữ liệu quản trị. Hãy thử lại.",
  loading: "Đang tải…",
  tiles: {
    total: "Người dùng",
    totalSub: (joined7d: number) => `+${joined7d} mới trong 7 ngày`,
    active1d: "Hoạt động hôm nay",
    active1dSub: (active: number, total: number) => `${active}/${total} người, ${total > 0 ? Math.round((active / total) * 100) : 0}%`,
    active7d: "Hoạt động 7 ngày",
    active7dSub: (active30d: number) => `30 ngày: ${active30d}`,
  },
  peopleTitle: "Danh sách",
  empty: "Chưa có ai.",
  status: { waiting: "Chưa vào" },
  never: "Chưa từng",
  owner: "Bạn",
  columns: { seen: "Dùng gần nhất", gmail: "Gmail", spotify: "Spotify" },
  gmailToggle: (email: string) => `Cho ${email} dùng thử Gmail`,
  spotifyToggle: (email: string) => `Cho ${email} dùng Spotify`,
  more: (email: string) => `Thao tác với ${email}`,
  saved: (email: string) => `Đã cập nhật quyền của ${email}.`,
  badges: { gmail: "Gmail", spotify: "Spotify" },
} as const;

/** The dashboard tab: counts only, never what anybody wrote. */
export const DASHBOARD_COPY = {
  loading: "Đang tải số liệu…",
  signupsTitle: "Người dùng mới theo ngày",
  signupsRange: "30 ngày qua",
  signupsSum: (d7: number, d30: number) => `${d7} trong 7 ngày · ${d30} trong 30 ngày`,
  signupsSummary: (d30: number, peak: number) => `Biểu đồ cột: ${d30} tài khoản mới trong 30 ngày, nhiều nhất ${peak} một ngày.`,
  signupsTip: (n: number) => `${n} tài khoản mới`,
  usageTitle: "Mức dùng từng tính năng",
  usageHint: "Thanh: số người đang dùng so với tổng người dùng. Số: tổng, và phần tăng trong 7 ngày qua. Xếp theo số người dùng.",
  weekLabel: "7 ngày qua",
  features: {
    tasks: { label: "Việc", unit: "việc" },
    notes: { label: "Ghi chú", unit: "ghi chú" },
    habits: { label: "Thói quen", unit: "thói quen" },
    decks: { label: "Bộ thẻ học", unit: "bộ thẻ" },
    focus: { label: "Tập trung", unit: "phút" },
    review: { label: "Ôn tập", unit: "thẻ đã ôn" },
  },
  peopleOf: (n: number, total: number) => `${n}/${total} người`,
  feedbackTitle: "Góp ý",
  feedbackNone: "Chưa có góp ý nào.",
  feedbackOpen: "Xem góp ý",
  feedbackByCategory: "Theo phân loại",
  accessTitle: "Quyền dùng thử",
  gmailPeople: (n: number) => `${n} người`,
  spotifyPeople: (n: number, cap: number) => `${n}/${cap} người`,
  spotifyCapHint: "Spotify ở chế độ Development chỉ cho tối đa 5 tài khoản.",
  spotifyFull: "Đã đủ chỗ Spotify.",
} as const;

/** How many Spotify accounts an app in Development Mode may have (docs/spotify.md). */
export const SPOTIFY_DEV_LIMIT = 5;
