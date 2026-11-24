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

## 4. Trang Hôm nay

Hàng flex xuống dòng, gap 16px:

- **Nhắc việc** (`flex 1 1 340px`, max 480px, cao tối đa `100dvh - 170px`, danh sách cuộn bên trong): theo nhóm `TASK_GROUPS` (chấm màu + tên + số lượng). Mỗi việc: nút tròn hoàn thành 44×44 (vòng 22px; xong thì tô accent + dấu tick, chữ gạch ngang, mờ 0.6) · tiêu đề 14px/600 + thời gian 12px · nút sao 44×44 (sao vàng khi quan trọng). `aria-label` đầy đủ: "Hoàn thành: …", "Đánh dấu quan trọng: …", `aria-pressed`.
- Cột phải (`flex 1.6 1 440px`):
  - **Dòng thời gian hôm nay**: số ngày "24" lớn (44px/800) + tiêu đề; mỗi việc của nhóm Hôm nay theo giờ: cột giờ 52px (tabular-nums) + thẻ (tiêu đề 15px/700, pill thẻ màu theo `TAG_VARS`, "Đã xong" / "Chưa làm"). Danh sách cuộn khi dài.
  - **Thói quen tuần này**: lưới `auto-fit minmax(170px,1fr)`, mỗi thẻ: tên, "5/7 ngày", thanh tiến độ 8px (`role="progressbar"`).
- Các trang Thói quen, Học tập, Gym, Lưu trữ: thẻ trạng thái trống "{Tên} sắp có" + nút "Về Kế hoạch".
- Khi làm bản thật, Hôm nay nên lấy dữ liệu từ cùng bảng việc của Kế hoạch (việc có ngày là hôm nay). Ở giai đoạn UI có thể giữ dữ liệu mẫu riêng.

## 5. Cảnh nền và chuyển động

- `scene/city-scene.svg` render **inline** (không dùng `<img>`, vì CSS phải chạm được các class bên trong). Gợi ý: Server Component đọc file bằng `fs` rồi `dangerouslySetInnerHTML`, hoặc import dạng chuỗi.
- `scene/city-scene.css` import một lần toàn cục. Wrapper: `<div class="nx-scene nx-lv{n}" data-theme="light|dark">`.
- Ngày/đêm: `data-theme="dark"` bật đèn cửa sổ, trăng, sao, bảng LED "SÀI GÒN · VIỆT NAM", đèn du thuyền, đèn lồng bến.
- **Một mức chuyển động dùng chung** 0–4 (`LEVEL_LABELS`, `LEVEL_DESCRIPTIONS`), mặc định 4. Công tắc **"Giảm chuyển động khi làm việc"** mặc định bật → trang làm việc dùng `min(level, 2)`, Relax luôn dùng đúng `level` (`effectiveLevel` trong data.ts).
- Lớp phủ: ngày `rgba(255,255,255,veil)`, đêm `rgba(8,18,36,veil*0.8)`, veil mặc định 0.10 (Relax = 0). Độ nhòe nền mặc định 0px.
- **Màn hình rộng hơn 16:9:** `preserveAspectRatio="xMidYMax slice"` sẽ cắt mất bầu trời và chóp Landmark 81. Wrapper phải theo dõi kích thước (`ResizeObserver`) và đặt lại `viewBox` của SVG: `visibleH = 1600 * h / w`; nếu `visibleH >= 900` thì `0 0 1600 900`, ngược lại `0 ${min(20, 900 - visibleH)} 1600 ${visibleH}` (giữ đỉnh skyline ở y = 20, cắt bớt mặt sông phía dưới). Đã làm trong `src/components/scene/scene-layer.tsx`.
- Tạm dừng animation khi tab bị ẩn (`visibilitychange` → class `nx-paused`). Tôn trọng `prefers-reduced-motion`.

## 6. Trang Relax

Cột trái, rộng tối đa 440px, các panel xếp dọc (để cảnh bên phải thoáng). **Không còn khối đồng hồ** (máy tính đã có sẵn giờ).

1. **Chuyển động nền**: "Mức: {nhãn}", slider 0–4 (`aria-valuetext`), hàng nhãn Tĩnh · Rất nhẹ · Nhẹ · Vừa · Sống động, mô tả mức, công tắc "Giảm chuyển động khi làm việc" (`role="switch"`). Khi đang trong phiên Pomodoro tập trung, hiện thêm dòng "Đang trong phiên tập trung: nền tạm đứng yên."
2. **Âm nhạc**: tiêu đề + tablist 2 tab **Spotify · Âm thanh nền** (`role="tablist"`, tab đang chọn tô `--selected`).
   - **Spotify, chưa kết nối**: mô tả ngắn, nút "Kết nối Spotify" (nền `#1ed760`, chữ `#08130b`, icon nốt nhạc), ghi chú "Yêu cầu Spotify Premium."
   - **Spotify, đã kết nối**: ảnh bìa 56px bo 12px · tên bài (15px/800) · nghệ sĩ · playlist · "Đang phát trên Nexus" (xanh lá) · thanh tiến độ 6px + thời gian đã phát / độ dài (tabular-nums) · nút Bài trước / Phát–Tạm dừng (52px tròn, accent) / Bài tiếp theo · thanh âm lượng · chọn playlist (nút có `aria-pressed`) · công tắc **"Tạm dừng nhạc khi nghỉ"** (mặc định bật: sang giờ nghỉ Pomodoro thì tạm dừng, vào phiên tập trung kế tiếp thì phát lại nếu chính Pomodoro đã tạm dừng) · liên kết "Ngắt kết nối Spotify". Chi tiết kỹ thuật ở mục 12.
   - **Âm thanh nền**: giữ nguyên 4 hàng (`SOUNDS`): nút bật/tắt + thanh âm lượng (khóa và mờ khi tắt).
3. **Hẹn giờ**: tiêu đề + tablist **Pomodoro · Nghỉ nhanh** (mặc định Pomodoro).
   - **Pomodoro**:
     - Mẫu: **50/10 (mặc định)**, 25/5, Tùy chỉnh (`POMODORO_PRESETS`). Tùy chỉnh mở lưới 2 cột gồm 4 ô số: Tập trung (phút), Nghỉ ngắn (phút), Nghỉ dài (phút), Số phiên trước nghỉ dài (giới hạn `POMODORO_LIMITS`). Đổi mẫu thì đặt lại về phiên 1.
     - Vòng tiến độ 132px (SVG, r=52, nét 8, màu theo `PHASE_COLOR`, chạy theo thời gian còn lại). Ở giữa: thời gian mm:ss (30px, tabular-nums, `role="timer"`) + tên giai đoạn.
     - Bên phải vòng: tiêu đề "Tập trung · Phiên 2/4" hoặc "Nghỉ ngắn · 10 phút", hàng chấm tròn số phiên đã xong (`role="img"` + `aria-label`), select **"Gắn với việc"** (các việc chưa xong ở Kế hoạch + "Không gắn"), dòng "Đã xong n phiên Pomodoro cho việc này".
     - Nút: **Bắt đầu / Tạm dừng / Tiếp tục** (accent, có icon), **Bỏ qua**, **Đặt lại**. Công tắc **"Tự bắt đầu giai đoạn kế"** (mặc định bật).
     - Logic: hết phiên tập trung → +1 vào bộ đếm của việc đang gắn → nghỉ ngắn, hoặc nghỉ dài nếu `session % every === 0`. Hết nghỉ → tập trung phiên kế (sau nghỉ dài quay về phiên 1). "Bỏ qua" chuyển giai đoạn **không** cộng bộ đếm. Mỗi lần hết giờ: toast theo `POMODORO_MESSAGES` (khoảng 4 giây) + âm báo nếu bật trong Cài đặt.
     - Thời gian tính theo mốc kết thúc (`endAt = Date.now() + còn lại`), không đếm lùi từng giây, để không lệch khi tab ngủ.
     - **Trong giai đoạn tập trung đang chạy, cảnh nền dùng mức 0 (Tĩnh)** ở mọi trang. Hết tập trung thì trả lại mức hiệu lực bình thường.
     - Lưu `localStorage`: cấu hình, giai đoạn, phiên, `endAt`/còn lại, việc đang gắn, bộ đếm theo việc. Tải lại trang vẫn chạy tiếp đúng giờ.
     - Tiêu đề tab trình duyệt khi đang chạy: "mm:ss · Tập trung · Nexus".
   - **Nghỉ nhanh**: giữ như cũ: nút 5 / 10 / 15 phút + ô "Tùy chỉnh" (1–180 phút), đang chạy có "Dừng", hết giờ có "Về Hôm nay" / "Nghỉ thêm".
4. **Chip Pomodoro trên thanh trên cùng** (mọi trang, hiện khi Pomodoro đã bắt đầu, nằm trước nút sáng/tối): khung pill gồm chấm màu giai đoạn + thời gian còn lại + tên giai đoạn (bấm → sang Relax, mở tab Pomodoro) và nút nhỏ 40px Tạm dừng / Tiếp tục (`aria-label` tương ứng).

**Chế độ ngắm cảnh** (chỉ Relax): giữ nguyên như trước.
- Vào: nút "Ngắm cảnh" hoặc click vào nền trống. Sidebar trượt trái và mờ đi, main mờ đi (0.4s). Thông báo 3 giây: "Rê chuột sang mép trái, nhấn Esc hoặc chạm màn hình để hiện lại".
- Rê chuột vào dải 18px mép trái: hiện sidebar, rời chuột thì ẩn lại. Rê vào dải 28px mép dưới: hiện bảng nhỏ có slider mức chuyển động.
- Thoát: Esc, click/chạm nền, nút "Hiện giao diện" góc dưới phải, hoặc chọn trang khác.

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

## 10. Trang Kế hoạch (bảng dòng như Notion)

Panel kính đục hơn (`--panel-dense`: sáng `rgba(255,255,255,.93)`, tối `rgba(14,24,38,.92)`), cao tối đa `100dvh - 150px`, bảng cuộn bên trong.

- **Đầu panel:** tiêu đề "Tất cả việc" (20px/800) + **câu trích dẫn** (14px, nghiêng, màu muted, tác giả đậm). Bấm vào câu → chế độ sửa: textarea nội dung + ô "Tác giả" + "Hủy" / "Lưu". Enter lưu, Shift+Enter xuống dòng, Esc hủy, không cho lưu khi trống. Lưu `localStorage`. Mặc định `DEFAULT_QUOTE`.
- **Thanh công cụ:** trái là bộ lọc dạng nút bấm có số đếm **Tất cả · Chưa xong · Quá hạn** (`aria-pressed`). Phải là nút icon kính lúp (40px, `aria-label="Tìm việc"`, `aria-expanded`) và nút **"+ Việc mới"** (accent, bóng nhẹ `0 2px 8px rgba(31,111,120,.3)`).
  - Bấm kính lúp → hiện ô "Tìm việc" (200px) bên trái icon, tự focus. Bấm ra ngoài khi trống thì đóng. Esc xóa từ khóa và đóng. Khi có từ khóa, icon chuyển màu accent. Tìm trong tên + ghi chú.
  - Không có ô "Nhóm theo", không có bộ lọc "7 ngày tới". Không hiện nút "+ Thêm việc" ở thanh trên cùng khi đang ở trang này.
- **Bảng:** một danh sách phẳng, **không nhóm** (không có tiêu đề nhóm Môn học / Cá nhân). Dùng `div` + ARIA `role="table/row/columnheader/cell"` (hoặc `<table>` thật nếu không chèn phần tử lạ giữa các thẻ bảng). Lưới cột: `52px | minmax(220px,3fr) | 104px | 156px | 116px | 150px | minmax(180px,3fr)`, bảng tối thiểu 980px (cuộn ngang khi hẹp), hàng tiêu đề cột sticky.
  - Cột: ô tick (vuông bo 6px, 20px) · **Tên việc** (button mở cửa sổ chi tiết, 14px/700, cắt "…") · **Môn** (pill `COURSE_PILL`, '' hiển thị "Cá nhân") · **Trạng thái** (pill có chấm màu, bấm để chuyển vòng `STATUS_NEXT`) · **Ưu tiên** (pill `PRIORITY_PILL`) · **Ngày giờ** ("Hôm nay · 16:00", "Ngày mai · 19:30", "Hôm qua · …", còn lại "dd/mm · HH:MM") · **Ghi chú** (muted, cắt "…", `title` đầy đủ).
  - **Quá hạn** = chưa xong và `date+time` < bây giờ: vạch đỏ 3px mép trái hàng (`box-shadow: inset 3px 0 0`), ngày đỏ đậm + icon đồng hồ báo thức.
  - Sắp xếp: quá hạn → chưa xong theo ngày giờ tăng dần → đã xong (mờ 0.55, gạch ngang).
  - Dòng cuối: ô nhập "+ Việc mới, nhấn Enter" → tạo việc (mặc định Cá nhân, hôm nay 20:00, ưu tiên Trung bình) rồi mở cửa sổ chi tiết.
  - Không có kết quả: "Không có việc nào khớp bộ lọc."

**Cửa sổ chi tiết việc** (`role="dialog"`, `aria-modal`, rộng tối đa 640px, nền `--menu`, bo 20px, lớp phủ `rgba(8,14,20,.45)`; đóng bằng Esc, bấm lớp phủ, nút X hoặc "Xong"):
- Tên việc (input 24px/800) · Môn (select: Cá nhân, SWD392, MMA301, SDN302, EXE101) · Trạng thái (3 nút) · Ưu tiên (Cao / Trung bình / Thấp) · Ngày + Giờ (`type=date`, `type=time`) và nhãn "Quá hạn" nếu có.
- **Việc con:** checklist + đếm "1/3" + ô "+ Thêm việc con, nhấn Enter".
- **Ghi chú** (textarea).
- **Ghi chú liên kết:** chip (bấm → sang trang Ghi chú, mở ghi chú đó; nút x để bỏ liên kết) + select "+ Liên kết ghi chú…".
- **File đính kèm:** vùng kéo thả nét đứt (UI, chưa lưu file).
- Chân: "Xóa việc" (màu `--danger`, toast "Đã xóa việc.") và "Xong".

## 11. Trang Ghi chú (một mục → ghi chú, kiểu quản lý tài liệu của Word)

Hai panel cạnh nhau, cao `100dvh - 150px`, xuống dòng khi hẹp.

- **Cột Mục** (240px): tiêu đề "MỤC", "Tất cả ghi chú" + `NOTE_CATEGORIES` (ô màu 10px, tên, số lượng, mục đang chọn tô `--selected`). Cuối cột ô "+ Mục mới, nhấn Enter" (màu lấy vòng trong `NEW_CATEGORY_COLORS`).
- **Danh sách** (khi chưa mở ghi chú): đầu có tên mục + "n ghi chú", ô "Tìm ghi chú", nút "+ Ghi chú mới" (accent).
  - "ĐÃ GHIM": lưới thẻ `minmax(220px,1fr)`: icon ghim + tiêu đề, 2 dòng xem trước, chấm màu mục · thời gian sửa.
  - "TẤT CẢ": các dòng 56px: icon tài liệu (màu mục), tiêu đề + dòng xem trước, tên mục, thời gian sửa (canh phải).
  - Trống: "Mục này chưa có ghi chú. Bấm “+ Ghi chú mới” để bắt đầu."
- **Tạo ghi chú** (dialog 480px): **Mục** (select, mặc định mục đang mở hoặc Hộp thư) → **Tiêu đề** (bắt buộc, Enter để tạo) → **Mẫu** (`NOTE_TEMPLATES`: Trống / Bài học / Ghi chú họp) → "Hủy" / "Tạo ghi chú" → mở ngay trình soạn thảo. Nút "+ Thêm việc" ở thanh trên cùng đổi thành "+ Ghi chú mới" khi ở trang này.
- **Trình soạn thảo:** thanh trên: nút quay lại (tên mục) · đường dẫn "Ghi chú / {Mục} / {Tiêu đề}" · nút "Ghim" (`aria-pressed`). Nội dung rộng tối đa 760px: tiêu đề sửa trực tiếp (32px/800) · pill mục + "Sửa lần cuối …" · **Việc liên kết** (chip, bấm → trang Kế hoạch mở cửa sổ việc đó; trống thì "Chưa có. Liên kết từ cửa sổ chi tiết của một việc.") · các khối: tiêu đề (21px/800), đoạn văn, checklist (tick được), code (nền `--code-bg`, monospace), trích dẫn (viền trái accent) · ô "Viết tiếp… Gõ / để chèn…" ở cuối.
  - Bản thật: dùng trình soạn thảo khối (gợi ý TipTap hoặc BlockNote) có lệnh `/`. Bản UI hiện tại chỉ cần hiển thị khối và cho tick checklist, sửa tiêu đề, viết tiếp.
- Liên kết **hai chiều** chỉ lưu một phía: `PlanTask.links` chứa id ghi chú; trình soạn thảo tự tìm các việc trỏ tới ghi chú đó.

Token bổ sung: `--panel-dense`, `--thead` (sáng `rgba(248,250,249,.98)`, tối `rgba(22,33,47,.98)`), `--code-bg` (sáng `#eef2f1`, tối `rgba(255,255,255,.07)`), `--late` (sáng `#b3261e`, tối `#ff8a80`).

## 12. Spotify (Web Playback SDK)

Mục tiêu: Nexus là một thiết bị Spotify Connect tên "Nexus", phát playlist của chính bạn trong trình duyệt với giao diện của Nexus (mục 6.2).

**Điều kiện**
- Tài khoản **Spotify Premium** (bắt buộc với Web Playback SDK, và từ 2/2026 bắt buộc với chủ app ở Development Mode). App ở Development Mode chỉ cho tối đa 5 người dùng, đủ cho dùng cá nhân.
- Tạo app trên Spotify for Developers, chọn Web API + Web Playback SDK, thêm redirect URI.
- **Không dùng `localhost` làm redirect URI.** Spotify chỉ chấp nhận HTTPS hoặc loopback IP. Khi chạy dev, mở app bằng `http://127.0.0.1:3100` và đăng ký `http://127.0.0.1:3100/api/spotify/callback`. Lúc deploy, thêm URI HTTPS của domain thật.

**Luồng đăng nhập: Authorization Code with PKCE**
1. `GET /api/spotify/login`: tạo `code_verifier` và `state`, lưu cookie httpOnly, chuyển hướng tới `https://accounts.spotify.com/authorize` với `SPOTIFY_SCOPES`.
2. `GET /api/spotify/callback`: kiểm tra `state`, đổi `code` lấy token tại `https://accounts.spotify.com/api/token`. Lưu `refresh_token` trong cookie httpOnly + Secure + SameSite=Lax (mã hóa nếu được). Không đưa refresh token xuống client.
3. `GET /api/spotify/token`: dùng refresh token lấy access token mới (hết hạn sau khoảng 1 giờ), trả `{ accessToken, expiresAt }` cho SDK.
4. `POST /api/spotify/logout`: xóa cookie.
- Biến môi trường: `SPOTIFY_CLIENT_ID`, `SPOTIFY_REDIRECT_URI`, `SPOTIFY_COOKIE_SECRET`. Thêm vào `.env.example`, không commit `.env.local`.

**Phía client**
- Nạp `https://sdk.scdn.co/spotify-player.js` một lần (chỉ khi người dùng đã kết nối), tạo `Spotify.Player` trong `window.onSpotifyWebPlaybackSDKReady` với `name: 'Nexus'`, `getOAuthToken` gọi `/api/spotify/token`, `volume` từ thanh âm lượng.
- Khi `ready` → nhận `device_id` → chuyển phát sang thiết bị Nexus qua Web API (`PUT /v1/me/player`, `device_ids`). Chọn playlist → phát bằng `PUT /v1/me/player/play` với `context_uri`.
- Danh sách playlist: `GET /v1/me/playlists`. Bộ lọc nhanh có thể ghim vài playlist do bạn chọn.
- Nghe `player_state_changed` để cập nhật tên bài, nghệ sĩ, ảnh bìa, vị trí, trạng thái phát. Thanh tiến độ nội suy theo thời gian giữa các sự kiện.
- Xử lý lỗi: `account_error` (không phải Premium) → hiện "Cần Spotify Premium để phát trong Nexus". `authentication_error` → về trạng thái chưa kết nối. Mất mạng → toast.
- Tích hợp Pomodoro: khi sang giờ nghỉ và công tắc "Tạm dừng nhạc khi nghỉ" bật → `player.pause()` và ghi nhớ là Pomodoro đã dừng. Vào phiên tập trung → `player.resume()` nếu chính Pomodoro đã dừng.
- Kiểm tra lại scope và endpoint với tài liệu Spotify hiện hành: Development Mode giới hạn một số endpoint từ 2/2026.
