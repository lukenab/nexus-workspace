# Prompt cho Claude Code (dán vào VS Code)

> Gợi ý: dùng **Opus 5.5** cho bước 0 (đọc và lên kế hoạch), sau đó chuyển **Sonnet 5.5** cho các bước dựng.

---

Bạn sẽ dựng toàn bộ giao diện cho dự án **Nexus**, một web quản lý lịch trình cá nhân, bám sát bản xem trước đã được duyệt.

## Bối cảnh
- Repo git ở `D:\10_Workspace\Work\Nexus`. App Next.js nằm trong thư mục con `nexus/` (App Router, TypeScript, Tailwind, ESLint, `src/`, đã chạy `shadcn init`).
- Gói bàn giao ở `docs/nexus-handoff/` gồm:
  - `SPEC.md`: đặc tả chi tiết, đọc kỹ trước khi làm.
  - `reference/artifact-source.html`: markup + logic của bản xem trước. Đây là nguồn sự thật về bố cục, kích thước, câu chữ.
  - `reference/data.ts`: dữ liệu mẫu, icon, nhãn, kiểu dữ liệu. Dùng lại nguyên văn.
  - `tokens/globals.tokens.css`: màu sáng/tối, bo góc.
  - `scene/city-scene.svg` + `scene/city-scene.css`: cảnh nền Sài Gòn có chuyển động và ngày/đêm.
  - `assets/icon.svg`, `assets/icon-app.svg`: logo.

## Mục tiêu
Dựng lại UI giống bản xem trước khoảng 95% trở lên, chỉ dùng dữ liệu mẫu, chưa có backend hay đăng nhập thật. Tất cả chữ hiển thị bằng tiếng Việt, đúng câu chữ trong reference.

## Ràng buộc kỹ thuật
- Next.js App Router + TypeScript strict, Tailwind (dùng token qua CSS variables), shadcn/ui chỉ khi thật sự cần (Slider, Switch, Tabs, DropdownMenu). Phải chỉnh style cho khớp bản xem trước, không để style mặc định của shadcn.
- Icon: dùng đúng các path trong `data.ts` qua một component `<Icon d=… />` (24×24, stroke 1.9). Không thay bằng bộ icon khác.
- Font Be Vietnam Pro qua `next/font/google` (400–800), biến `--font-sans`.
- State: Zustand. Lưu `settings` và trạng thái thu gọn sidebar vào `localStorage`. Tránh nháy sai theme khi tải trang.
- Trạng thái giao diện (đang chọn, thu gọn, đang bấm, ngày/đêm) đổi bằng class hoặc data-attribute, **không** bằng inline style.
- Cảnh nền render inline SVG (không dùng `<img>`), CSS import toàn cục. Tạm dừng animation khi tab ẩn, tôn trọng `prefers-reduced-motion`.
- Khung app cao đúng một màn hình (`h-dvh`), danh sách cuộn bên trong. Dưới 760px thì trang cuộn bình thường.
- Trợ năng theo mục 9 của SPEC.

## Cấu trúc gợi ý
```
src/app/layout.tsx, globals.css, (app)/[page]/page.tsx hoặc một route với state trang
src/components/shell/   AppShell, Sidebar, Topbar, AvatarMenu, Toast, ScenicOverlay
src/components/scene/   CityScene, city-scene.css, city-scene.svg
src/components/plan/    ReminderList, ReminderItem, Timeline, HabitCards
src/components/relax/   ClockCard, MotionCard, SoundsCard, BreakTimerCard
src/components/settings/ SettingsPanel, SettingRow, tabs (Appearance, Reminders, Account)
src/components/ui/      Icon, Switch, Segmented, Slider (bọc shadcn nếu dùng)
src/lib/data.ts (từ reference), src/store/*.ts
```
Có thể điều chỉnh nếu có lý do, nhưng nói rõ lý do trong kế hoạch.

## Cách làm
0. **Đọc và lên kế hoạch.** Đọc SPEC, data.ts, tokens và lướt reference. Kiểm tra `nexus/` hiện có gì (package.json, phiên bản Next và Tailwind, shadcn đã init chưa). Viết kế hoạch ngắn theo các giai đoạn bên dưới, liệt kê điểm chưa rõ, rồi **dừng lại chờ tôi duyệt**.
1. Token, font, theme sáng/tối/tự động, component `Icon`.
2. `AppShell` + `CityScene` (ngày/đêm, 5 mức chuyển động, veil, blur) + `Sidebar` (kể cả thu gọn) + `Topbar` + menu ảnh đại diện + toast.
3. Trang Hôm nay / Kế hoạch: Nhắc việc, Dòng thời gian, Thói quen, nút Thêm việc. Các trang còn lại: trạng thái "sắp có".
4. Relax: đồng hồ, chuyển động, âm thanh nền (chỉ giao diện), hẹn giờ nghỉ (có tùy chỉnh), chế độ ngắm cảnh.
5. Cài đặt: panel tab với `SettingRow`, 3 tab.
6. Hoàn thiện: responsive dưới 760px, trợ năng, `prefers-reduced-motion`, tạm dừng khi ẩn tab, favicon từ `assets/icon.svg`.

## Kiểm tra sau mỗi giai đoạn
- `npm run lint` và `npm run build` không lỗi.
- Chạy `npm run dev` và tự kiểm tra trên trình duyệt so với reference: bố cục, khoảng cách, màu ở cả sáng và tối, các tương tác của giai đoạn đó.
- Báo lại ngắn: đã làm gì, file nào, còn lệch gì so với bản xem trước.

## Git
- Làm trên nhánh `feat/ui-shell`. Mỗi giai đoạn một commit, message ngắn bằng tiếng Anh (ví dụ `feat(shell): sidebar with collapse`).
- **Không** thêm `Co-Authored-By` hay bất kỳ trailer nào nhắc tới Claude hoặc Anthropic. Commit chỉ mang tên tác giả của tôi.
- Không push, không merge khi chưa hỏi tôi.

## Khi xong
Tóm tắt những gì đã dựng, cách chạy, danh sách điểm còn khác so với bản xem trước (nếu có) và gợi ý bước tiếp theo (database, đăng nhập Google, nhắc lịch thật).
