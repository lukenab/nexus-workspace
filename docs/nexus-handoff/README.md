# Nexus handoff

1. Giải nén thư mục này vào `D:\10_Workspace\Work\Nexus\docs\nexus-handoff\`.
2. Mở `D:\10_Workspace\Work\Nexus` trong VS Code, mở Claude Code.
3. Chọn Opus 5.5, dán nội dung `PROMPT.md` (phần sau dấu `---`). Duyệt kế hoạch ở bước 0, rồi chuyển sang Sonnet 5.5 để dựng.
4. Đã dựng xong phần đầu: dán `PROMPT_UPDATE.md` để thêm trang Kế hoạch và Ghi chú.
5. Sau đó dán `PROMPT_RELAX.md` để làm Relax mới (Pomodoro, Spotify).

| Thư mục | Nội dung |
|---|---|
| `SPEC.md` | Đặc tả UI: bố cục, từng trang, chuyển động, trạng thái, trợ năng |
| `PROMPT.md` | Prompt cho Claude Code (dựng UI lần đầu) |
| `PROMPT_UPDATE.md` | Prompt cập nhật trang Kế hoạch + Ghi chú |
| `PROMPT_RELAX.md` | Prompt Relax mới: Pomodoro, Spotify (Web Playback SDK), chip trên thanh trên cùng |
| `reference/artifact-source.html` | Markup + logic của bản xem trước đã duyệt (chỉ để tham chiếu) |
| `reference/data.ts` | Dữ liệu mẫu, icon, nhãn, kiểu dữ liệu (đã kiểm tra TypeScript strict) |
| `tokens/globals.tokens.css` | Màu sáng/tối, bo góc, khoảng cách |
| `scene/city-scene.svg` | Cảnh nền Sài Gòn (ngày + đêm trong một file) |
| `scene/city-scene.css` | Animation, 5 mức chuyển động, chuyển ngày/đêm |
| `assets/icon.svg` | Logo "Phố chữ N" (favicon) |
| `assets/icon-app.svg` | Logo trên nền accent bo góc (icon app / PWA) |

Xem trước bản đã duyệt: https://claude.ai/artifact/Eu2G4dQuyCugDva1tkrPeP
