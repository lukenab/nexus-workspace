# Nexus

Web quản lý lịch trình cá nhân: nhắc việc, dòng thời gian, thói quen, góc Relax với cảnh Sài Gòn động.
Hiện là **bản UI với dữ liệu mẫu** (chưa có backend, chưa đăng nhập thật).

## Chạy

```bash
npm install
npm run dev      # http://localhost:3000 (chuyển tới /today)
npm run lint
npm run build && npm start
```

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
- **URL giữ trạng thái mở**: `/plan?task=<id>` mở cửa sổ chi tiết việc, `/note?note=<id>` mở ghi chú (nút Back đóng lại). Liên kết việc ↔ ghi chú chỉ lưu ở `PlanTask.links`.
