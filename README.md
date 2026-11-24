# Nexus

Web quản lý lịch trình cá nhân: nhắc việc, dòng thời gian, thói quen, góc Relax với cảnh Sài Gòn động.
Hiện là **bản UI với dữ liệu mẫu** (chưa có backend, chưa đăng nhập thật).

## Chạy

```bash
npm install
npm run dev      # mở http://127.0.0.1:3100 (chuyển tới /today)
npm run lint
npm run build && npm start   # cũng chạy cổng 3100
```

Luôn mở bằng **http://127.0.0.1:3100**, không dùng `localhost`: Spotify chỉ chấp nhận redirect URI dạng IP loopback, và cookie phiên Spotify gắn với đúng host đó. Dữ liệu `localStorage` của `localhost` và `127.0.0.1` cũng là hai kho riêng.

## Spotify (tùy chọn)

Không cấu hình thì tab Spotify ở Relax chạy **bản xem trước** (mô phỏng, không phát nhạc). Để phát thật:

1. Tạo app ở [Spotify for Developers](https://developer.spotify.com/dashboard) bằng tài khoản Premium: chọn **Web API** và **Web Playback SDK**, redirect URI `http://127.0.0.1:3100/api/spotify/callback`, rồi thêm tài khoản của bạn ở **User Management** (Development Mode tối đa 5 người).
2. Chép `.env.example` thành `.env.local` (không commit) và điền:
   - `SPOTIFY_CLIENT_ID`: Client ID của app. Không cần Client Secret (luồng PKCE).
   - `SPOTIFY_REDIRECT_URI`: giữ nguyên nếu chạy cổng 3100.
   - `SPOTIFY_COOKIE_SECRET`: chuỗi ngẫu nhiên ≥ 32 ký tự, ví dụ `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
3. Khởi động lại `npm run dev` (biến môi trường chỉ được đọc khi khởi động và khi build).

Cách hoạt động:

- `/api/spotify/login` tạo PKCE verifier + state, lưu trong cookie mã hóa rồi chuyển sang Spotify; `/api/spotify/callback` đổi code lấy token và **chỉ lưu refresh token** trong cookie `httpOnly`, `SameSite=Lax`, mã hóa AES-GCM, giới hạn path `/api/spotify` (thêm `Secure` khi chạy HTTPS).
- `/api/spotify/token` dùng refresh token để cấp access token ngắn hạn cho Web Playback SDK (trả 204 khi chưa kết nối); `/api/spotify/logout` (POST) xóa cookie.
- SDK `sdk.scdn.co/spotify-player.js` chỉ được tải khi đã có phiên. Nexus xuất hiện như một thiết bị Spotify Connect tên "Nexus"; Nexus không tự giành phát nhạc từ thiết bị khác cho tới khi bạn bấm Phát hoặc chọn playlist.
- **Chọn nhạc**: nút "Chọn nhạc" mở hộp thoại lớn (`components/relax/music-picker.tsx`): playlist bên trái, bài hát bên phải (tìm không dấu, "Tải thêm" mỗi 50 bài, phím mũi tên). Bấm một bài hoặc "Phát tất cả" thì phát và đóng. Spotify chỉ cho xem danh sách bài của playlist do bạn tạo hoặc cộng tác (`GET /playlists/{id}/items`); các playlist khác vẫn phát cả playlist được.
- **Nhạc và Pomodoro** (luôn bật, không có công tắc): sang giờ nghỉ thì nhạc dừng rồi mới phát tiếng chuông; hết giờ nghỉ thì chuông kêu xong nhạc mới phát lại, và chỉ khi chính Pomodoro đã dừng nhạc. Nexus chỉ điều khiển được nhạc đang phát trên thiết bị "Nexus". Tiếng chuông bật/tắt ở Cài đặt → Nhắc việc → Âm báo.
- Lỗi được báo bằng tiếng Việt: thiếu Premium (`account_error`), phiên hết hạn (`authentication_error`), trình duyệt không hỗ trợ DRM, mất mạng, giới hạn tốc độ.

## Công nghệ

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript strict · Tailwind CSS 4 · shadcn/ui trên Base UI (Slider, Switch, Tabs, Menu) · Zustand · Be Vietnam Pro (`next/font`).

## Cấu trúc

```
src/
  app/
    (app)/            # các trang trong khung app: today, plan, relax, settings, note, habit, learn, gym, archive
    layout.tsx        # font, boot script chống nháy theme, AppStateSync
    globals.css       # Tailwind + token + variant (dark, collapsed, scenic, compact)
  assets/scene/       # city-scene.svg (render inline bằng Server Component)
  components/
    shell/            # AppShell, Sidebar, Topbar, AvatarMenu, ThemeToggle, Toaster, ScenicOverlay
    scene/            # CityScene (server) + SceneLayer (mức chuyển động, tạm dừng khi ẩn tab)
    plan/             # Hôm nay: nhắc việc, dòng thời gian, thói quen
    plan-table/       # Kế hoạch: bảng việc, trích dẫn, cửa sổ chi tiết việc
    notes/            # Ghi chú: mục, danh sách, tạo ghi chú, trình soạn thảo
    relax/ settings/ pages/
    ui/               # button, slider, switch, tabs, dropdown-menu (shadcn đã chỉnh style)
  config/             # điều hướng, icon, tùy chọn, mức chuyển động
  data/sample.ts      # dữ liệu mẫu
  hooks/ lib/ stores/ types/
  styles/             # tokens.css, city-scene.css
docs/nexus-handoff/   # gói bàn giao thiết kế (SPEC, reference, tokens, scene)
```

## Ghi chú kỹ thuật

- **Trạng thái giao diện bằng data-attribute**: `<html data-theme data-sidebar>`, `[data-shell] data-page / data-scenic / data-edge`, với các custom variant Tailwind (`dark:`, `collapsed:`, `scenic:`, `scenic-hidden:`, `compact:`).
- **Không nháy theme**: `src/lib/boot-script.ts` chạy trong `<head>` trước lần vẽ đầu, đọc `localStorage` (`nexus-settings`, `nexus-ui`). Store Zustand dùng `skipHydration` và được khôi phục sau hydrate trong `AppStateSync`.
- **Ngày giờ thật**: `<LiveDate>` điền giờ của người xem bằng inline script khi tải trang, sau đó tự cập nhật mỗi phút.
- **Lưu trữ**: settings, trạng thái thu gọn sidebar, việc ở Kế hoạch, trích dẫn, ghi chú và mục được lưu `localStorage`. Việc ở trang Hôm nay vẫn là dữ liệu mẫu trong bộ nhớ.
- **Pomodoro** (Relax): chỉ 2 giai đoạn Tập trung ↔ Nghỉ (mẫu 50/10, 25/5 hoặc Tùy chỉnh), hết giờ luôn tự chuyển và chạy tiếp. Giờ tính theo mốc kết thúc (`endAt`) và lưu `localStorage` (`nexus-pomodoro`, version 2, có `migrate` từ bản cũ). Một `PomodoroDriver` dùng chung nhịp 1 giây để chuyển giai đoạn, báo toast/âm báo, tạm dừng nhạc khi nghỉ và đặt tiêu đề tab.
- **Màn đồng hồ lớn** (`components/relax/focus-view.tsx`): tự vào 10 giây sau khi bấm Bắt đầu/Tiếp tục, hoặc ngay khi vào Relax / bấm nền trống lúc Pomodoro đã bắt đầu. Dùng lại `data-scenic` để ẩn sidebar và main; cảnh nền vẫn chuyển động. Phím: Space tạm dừng/tiếp tục, F toàn màn hình, Esc thoát (thoát xong không tự vào lại cho tới lần Bắt đầu/Tiếp tục kế tiếp). Chế độ ngắm cảnh chỉ còn vào bằng click nền khi Pomodoro chưa bắt đầu.
- **Nhạc**: `src/lib/music/` định nghĩa interface `MusicPlayer`; `MockPlayer` (bản xem trước) và `SpotifyPlayer` cùng cài đặt nó. `<html data-spotify="on|preview">` cho client biết server đã cấu hình Spotify (chỉ là cờ, không chứa bí mật).
- **URL giữ trạng thái mở**: `/plan?task=<id>` mở cửa sổ chi tiết việc, `/note?note=<id>` mở ghi chú (nút Back đóng lại). Liên kết việc ↔ ghi chú chỉ lưu ở `PlanTask.links`.
