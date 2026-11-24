# Nexus UI spec (bản xem trước đã duyệt)

Nguồn sự thật: `reference/artifact-source.html` (markup + logic của bản xem trước), `reference/data.ts` (dữ liệu, icon, nhãn), `tokens/globals.tokens.css` (màu, bo góc), `scene/` (cảnh nền). Mọi chữ trên giao diện là tiếng Việt, giữ đúng câu chữ trong reference.

Giai đoạn này **chỉ dựng UI với dữ liệu mẫu**, chưa có backend, chưa đăng nhập thật.

---

## 1. Bố cục tổng

- Khung app cao đúng một màn hình: `h-dvh` (tối thiểu 640px), `overflow-hidden`. Trang **không** dài ra khi thêm việc; các danh sách tự cuộn bên trong.
- Lớp dưới cùng: cảnh nền `CityScene` (absolute, phủ kín, `inset: -16px`), phía trên là lớp phủ màu (veil), rồi tới lớp nội dung.
- Lớp nội dung: hàng flex, `gap 20px`, `padding 20px`, xuống dòng khi hẹp.
  - `Sidebar`: `flex: 1 1 232px` (mở) hoặc `0 0 76px` (thu gọn), panel kính.
  - `main`: `flex: 999 1 560px; min-width: 0`, cột dọc `gap 16px`, tự cuộn khi cao hơn màn hình.
- Panel kính: nền `var(--panel)`, `backdrop-filter: blur(16px)`, viền `1px var(--panel-line)`, bo `24px`.
- Font: Be Vietnam Pro (400–800) qua `next/font/google`, biến `--font-sans`.
- **Dưới 760px**: bỏ khóa chiều cao, trang cuộn bình thường, sidebar xếp lên trên.

## 2. Sidebar

- Đầu: logo "Phố chữ N" (`LOGO_PATH`, 30px, nét 2) + chữ **Nexus** (26px, 800, letter-spacing -0.03em) + nút thu gọn (44×44, icon panel-left; `aria-label` "Thu gọn thanh bên" / "Mở rộng thanh bên", `aria-expanded`).
- Điều hướng: `NAV` trong data.ts, mỗi mục là button 44px cao, icon 20px + nhãn 14px/600, bo 14px. Mục đang mở: nền `var(--selected)`, chữ `var(--selected-ink)`, `aria-current="page"`. Hover: `var(--hover)`. "Lưu trữ" cách nhóm trên 16px.
- Cuối: "GHI NHANH" (label 12px/700, letter-spacing .08em) + textarea 4 dòng, placeholder "Đang nghĩ gì? Gõ ở đây…".
- **Thu gọn**: rộng 76px, chỉ còn icon (căn giữa), ẩn chữ Nexus và Ghi nhanh, logo và nút thu gọn xếp dọc; mỗi mục có `title` + `aria-label` là tên trang.
- Bài học từ bản xem trước: trạng thái (thu gọn, mục đang chọn, nút đang bấm) phải đổi bằng class / data-attribute (Tailwind `data-[state=…]:`), **không** bằng inline style, nếu không CSS sẽ không thắng được.

## 3. Thanh trên cùng (header, mọi trang)

- Trái: tiêu đề trang (30px/800) + dòng phụ "{Thứ, ngày tháng năm thật} · {n} việc hôm nay còn lại".
- Phải (theo thứ tự): "Ngắm cảnh" (chỉ ở Relax, nút accent có icon mắt) · "+ Thêm việc" (ẩn ở Relax và Cài đặt) · nút sáng/tối (44px tròn, icon trăng khi đang sáng, mặt trời khi đang tối; `aria-label` "Chuyển sang giao diện tối/sáng") · ảnh đại diện (44px tròn, nền accent, chữ "L").
- Menu ảnh đại diện (`role="menu"`, Esc để đóng): tên "Luke" + "Đăng nhập bằng Google"; "Tài khoản và dữ liệu" (mở Cài đặt → tab Tài khoản); "Cài đặt" (tab Giao diện); "Đăng xuất" (màu `--danger`, chỉ hiện thông báo "Bản xem trước chưa có đăng nhập thật.").
- "+ Thêm việc": thêm việc mẫu "Việc mới số n" vào nhóm Hôm nay, 20:30, thẻ Dự án.

## 4. Trang Hôm nay và Kế hoạch (cùng nội dung)

Hàng flex xuống dòng, gap 16px:

- **Nhắc việc** (`flex 1 1 340px`, max 480px, cao tối đa `100dvh - 170px`, danh sách cuộn bên trong): theo nhóm `TASK_GROUPS` (chấm màu + tên + số lượng). Mỗi việc: nút tròn hoàn thành 44×44 (vòng 22px; xong thì tô accent + dấu tick, chữ gạch ngang, mờ 0.6) · tiêu đề 14px/600 + thời gian 12px · nút sao 44×44 (sao vàng khi quan trọng). `aria-label` đầy đủ: "Hoàn thành: …", "Đánh dấu quan trọng: …", `aria-pressed`.
- Cột phải (`flex 1.6 1 440px`):
  - **Dòng thời gian hôm nay**: số ngày "24" lớn (44px/800) + tiêu đề; mỗi việc của nhóm Hôm nay theo giờ: cột giờ 52px (tabular-nums) + thẻ (tiêu đề 15px/700, pill thẻ màu theo `TAG_VARS`, "Đã xong" / "Chưa làm"). Danh sách cuộn khi dài.
  - **Thói quen tuần này**: lưới `auto-fit minmax(170px,1fr)`, mỗi thẻ: tên, "5/7 ngày", thanh tiến độ 8px (`role="progressbar"`).
- Các trang Ghi chú, Thói quen, Học tập, Gym, Lưu trữ: thẻ trạng thái trống "{Tên} sắp có" + nút "Về Kế hoạch".

## 5. Cảnh nền và chuyển động

- `scene/city-scene.svg` render **inline** (không dùng `<img>`, vì CSS phải chạm được các class bên trong). Gợi ý: Server Component đọc file bằng `fs` rồi `dangerouslySetInnerHTML`, hoặc import dạng chuỗi.
- `scene/city-scene.css` import một lần toàn cục. Wrapper: `<div class="nx-scene nx-lv{n}" data-theme="light|dark">`.
- Ngày/đêm: `data-theme="dark"` bật đèn cửa sổ, trăng, sao, bảng LED "SÀI GÒN · VIỆT NAM", đèn du thuyền, đèn lồng bến.
- **Một mức chuyển động dùng chung** 0–4 (`LEVEL_LABELS`, `LEVEL_DESCRIPTIONS`), mặc định 4. Công tắc **"Giảm chuyển động khi làm việc"** mặc định bật → trang làm việc dùng `min(level, 2)`, Relax luôn dùng đúng `level` (`effectiveLevel` trong data.ts).
- Lớp phủ: ngày `rgba(255,255,255,veil)`, đêm `rgba(8,18,36,veil*0.8)`, veil mặc định 0.10 (Relax = 0). Độ nhòe nền mặc định 0px.
- Tạm dừng animation khi tab bị ẩn (`visibilitychange` → class `nx-paused`). Tôn trọng `prefers-reduced-motion`.

## 6. Trang Relax

Cột trái, rộng tối đa 440px, các panel xếp dọc (để cảnh bên phải thoáng):

1. **Đồng hồ**: giờ:phút thật 64px/300 tabular-nums + "Thứ Ba, 24 tháng 11, 2026". Cập nhật mỗi phút (mỗi giây chỉ khi hẹn giờ đang chạy).
2. **Chuyển động nền**: "Mức: {nhãn}", slider 0–4 (`aria-valuetext`), hàng nhãn Tĩnh · Rất nhẹ · Nhẹ · Vừa · Sống động, mô tả mức, công tắc "Giảm chuyển động khi làm việc" (`role="switch"`).
3. **Âm thanh nền**: 4 hàng (`SOUNDS`): nút bật/tắt (icon + tên, `aria-pressed`) + slider âm lượng (khóa và mờ khi tắt). Dòng "Bản xem trước chưa phát âm thanh." (chưa cần audio thật).
4. **Hẹn giờ nghỉ**: nút 5 / 10 / 15 phút + ô "Tùy chỉnh" (số phút 1–180, nút "Bắt đầu", báo lỗi "Nhập thời gian nghỉ từ 1 đến 180 phút."). Đang chạy: đồng hồ đếm ngược 40px + "Dừng". Hết giờ: "Hết giờ nghỉ. Quay lại làm việc nhé." + "Về Hôm nay" + "Nghỉ thêm".

**Chế độ ngắm cảnh** (chỉ Relax):
- Vào: nút "Ngắm cảnh" hoặc click vào nền trống. Sidebar trượt trái và mờ đi, main mờ đi (0.4s). Thông báo 3 giây: "Rê chuột sang mép trái, nhấn Esc hoặc chạm màn hình để hiện lại".
- Rê chuột vào dải 18px mép trái: hiện sidebar, rời chuột thì ẩn lại. Rê vào dải 28px mép dưới: hiện bảng nhỏ có slider mức chuyển động.
- Thoát: Esc, click/chạm nền, nút "Hiện giao diện" góc dưới phải (mờ 0.75), hoặc chọn trang khác.

## 7. Trang Cài đặt

Một panel (max 940px), cột tab trái (`role="tablist"`, dọc) + nội dung phải (`role="tabpanel"`). Đầu nội dung: tiêu đề tab (20px/800) + mô tả. Mọi dòng dùng chung `SettingRow`: tên (14px/700) + mô tả (13px, muted) bên trái, điều khiển canh phải, ngăn bởi viền mảnh.

- **Giao diện**: ô xem trước (cảnh thu nhỏ đổi theo sáng/tối, độ đục, độ nhòe) · Chủ đề Sáng/Tối/Tự động · Độ đục lớp phủ 0–70% · Độ nhòe nền 0–12px · Chuyển động nền (cùng giá trị với Relax) · Giảm chuyển động khi làm việc.
- **Nhắc việc**: Giờ nhắc mặc định (select `REMIND_TIMES`, mặc định 07:00) · Nhắc trước 5/15/30 phút (mặc định 15) · Âm báo (công tắc, mặc định bật).
- **Tài khoản**: ảnh đại diện 52px + Luke + "Đăng nhập bằng Google" · Xuất dữ liệu (thông báo "Khi code thật, nút này sẽ tải về file nexus-data.json.") · Xóa dữ liệu mẫu (xóa thật danh sách việc + "Đã xóa dữ liệu mẫu.") · khung viền đỏ nhạt riêng chứa Đăng xuất.

Thông báo (toast): góc dưới giữa, `role="status"`, tự ẩn sau ~3.2 giây.

## 8. Trạng thái và lưu trữ

- Zustand: `ui` (trang hiện tại, thu gọn sidebar, ngắm cảnh, menu, tab cài đặt, toast), `settings` (themeMode, level, calmAtWork, veil, blur, remindAt, remindBefore, chime, sounds), `tasks`.
- `settings` và trạng thái thu gọn sidebar lưu `localStorage` (persist). Tránh nháy sai theme khi tải trang (đặt `data-theme` trên `<html>` sớm, ví dụ script nhỏ trong layout hoặc `next-themes`).
- Theme "Tự động": tối từ 18:00 đến 6:00, tính lại mỗi phút.

## 9. Trợ năng (bắt buộc)

Nút thật (`<button>`), vùng bấm ≥ 44px, `aria-label` cho nút chỉ có icon, focus nhìn thấy (`outline 2px var(--focus)`), tương phản chữ ≥ 4.5:1 ở cả sáng và tối, slider có nhãn, công tắc `role="switch"` + `aria-checked`, tab đúng chuẩn ARIA, Esc đóng menu / thoát ngắm cảnh.
