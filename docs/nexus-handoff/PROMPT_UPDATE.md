# Prompt cập nhật cho Claude Code: Kế hoạch + Ghi chú

> Dùng sau khi đã dựng xong (hoặc đang dựng) phần UI theo `PROMPT.md`. Gợi ý: **Opus 5.5** cho bước 0, **Sonnet 5.5** cho các bước còn lại.

---

Bản xem trước của Nexus vừa có thêm hai trang **Kế hoạch** và **Ghi chú**, cùng vài thay đổi nhỏ. Hãy cập nhật code cho khớp.

## Tài liệu (đã thay trong `docs/nexus-handoff/`)
- `SPEC.md`: đọc kỹ **mục 4** (Hôm nay đã tách khỏi Kế hoạch), **mục 10** (Kế hoạch) và **mục 11** (Ghi chú).
- `reference/data.ts`: phần "Kế hoạch & Ghi chú (bổ sung)" ở cuối file: kiểu dữ liệu, màu pill, việc mẫu (`dayOffset` tính từ hôm nay), ghi chú mẫu, mục, mẫu ghi chú, câu trích dẫn mặc định. Copy vào `src/lib/data.ts`.
- `tokens/globals.tokens.css`: thêm `--panel-dense`, `--thead`, `--code-bg`, `--late`.
- `reference/artifact-source.html`: markup + logic mới nhất, là nguồn sự thật khi SPEC chưa nói rõ.

## Thay đổi cần làm
1. **Điều hướng:** "Hôm nay" giữ nội dung cũ (nhắc việc, dòng thời gian, thói quen). "Kế hoạch" là trang bảng mới. "Ghi chú" là trang mới.
2. **Trang Kế hoạch** (SPEC mục 10):
   - câu trích dẫn sửa được khi bấm vào, có lưu;
   - bộ lọc Tất cả / Chưa xong / Quá hạn;
   - tìm kiếm chỉ hiện icon kính lúp, bấm mới mở ô nhập;
   - nút "+ Việc mới" màu accent trên thanh công cụ;
   - bảng **một danh sách phẳng, không nhóm**, đánh dấu quá hạn, đổi trạng thái bằng cách bấm pill;
   - dòng thêm nhanh ở cuối bảng;
   - **cửa sổ chi tiết việc** (dialog) có việc con, ghi chú, ghi chú liên kết, vùng file đính kèm, xóa việc.
3. **Trang Ghi chú** (SPEC mục 11):
   - cột Mục (có thêm mục mới);
   - danh sách kiểu Word (Đã ghim + Tất cả, tìm kiếm);
   - dialog tạo ghi chú: Mục → Tiêu đề → Mẫu;
   - trình soạn thảo: tiêu đề sửa được, ghim, việc liên kết, khối tiêu đề / đoạn / checklist / code / trích dẫn, ô viết tiếp.
4. **Liên kết hai chiều** giữa việc và ghi chú. Chỉ lưu `links` trên việc; ghi chú tự tìm các việc trỏ tới nó. Bấm chip ở bên nào cũng nhảy sang bên kia.
5. **Thanh trên cùng:**
   - ẩn "+ Thêm việc" ở trang Kế hoạch (vì thanh công cụ đã có nút riêng);
   - ở trang Ghi chú, nút đó đổi thành "+ Ghi chú mới".
   - Esc đóng theo thứ tự: dialog → menu → chế độ ngắm cảnh.
6. **State (Zustand):** thêm store `plan` (tasks, filter, query, quote) và `notes` (categories, notes, mục đang chọn, ghi chú đang mở). Lưu `localStorage` cho tasks, notes, categories, quote.

## Ràng buộc (giữ như cũ)
- Trạng thái giao diện đổi bằng class / data-attribute, không bằng inline style.
- Dialog đúng chuẩn trợ năng: `role="dialog"`, `aria-modal`, focus vào ô đầu tiên khi mở, trả focus về nút đã mở khi đóng, giữ focus trong dialog. Có thể dùng `Dialog` của shadcn, nhưng phải chỉnh style cho khớp.
- Vùng bấm ≥ 40–44px, `aria-label` cho nút chỉ có icon, tương phản đạt chuẩn ở cả sáng và tối.
- Trình soạn thảo ở giai đoạn này chỉ cần hiển thị khối như bản xem trước. Khi tôi yêu cầu thì mới thay bằng TipTap hoặc BlockNote.

## Cách làm
0. Đọc các mục SPEC nêu trên, so với code hiện có. Liệt kê file sẽ thêm hoặc sửa và các điểm chưa rõ, rồi **dừng lại chờ tôi duyệt**.
1. Dữ liệu, token, store.
2. Trang Kế hoạch (bảng, thanh công cụ, câu trích dẫn).
3. Cửa sổ chi tiết việc.
4. Trang Ghi chú (mục, danh sách, dialog tạo, trình soạn thảo).
5. Liên kết hai chiều + thay đổi ở thanh trên cùng.

Sau mỗi bước:
- `npm run lint` và `npm run build` không lỗi;
- chạy `npm run dev` và tự kiểm tra ở cả sáng và tối, đối chiếu với reference;
- báo ngắn đã làm gì và còn lệch gì.

## Git
Tiếp tục trên nhánh `feat/ui-shell` (hoặc tạo `feat/plan-notes` nếu nhánh cũ đã merge). Mỗi bước một commit, message tiếng Anh ngắn. **Không** thêm `Co-Authored-By` hay trailer nào nhắc tới Claude hoặc Anthropic. Không push, không merge khi chưa hỏi tôi.
