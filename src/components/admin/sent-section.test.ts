import { describe, expect, it } from "vitest";
import { matchesSent } from "@/components/admin/sent-section";
import { SENT_COPY } from "@/config/admin-sent";
import type { Outgoing } from "@/lib/shares-api";

const sent = (title: string, recipientName: string): Outgoing => ({ id: "1", kind: "deck", deckKind: "cards", title, recipientName, itemCount: 3, status: "pending", createdAt: "2026-12-01T00:00:00Z" });

describe("finding something that was sent", () => {
  it("matches the title or the person, whatever the capitals and the accents", () => {
    const s = sent("Đường găng", "Nguyễn Văn Bình");
    expect(matchesSent(s, "")).toBe(true);
    expect(matchesSent(s, "  ")).toBe(true);
    expect(matchesSent(s, "duong gang")).toBe(true);
    expect(matchesSent(s, "ĐƯỜNG")).toBe(true);
    expect(matchesSent(s, "binh")).toBe(true);
    expect(matchesSent(s, "nguyen van")).toBe(true);
    expect(matchesSent(s, "an@")).toBe(false);
  });
  it("matches an address when the person had no name", () => {
    expect(matchesSent(sent("Từ vựng", "an@example.com"), "example")).toBe(true);
  });
});

describe("what the line under the title says", () => {
  it("tells flashcards from multiple choice, and a note from a deck", () => {
    expect(SENT_COPY.what("deck", "cards", 12)).toBe("Flashcard · 12 thẻ");
    expect(SENT_COPY.what("deck", "quiz", 5)).toBe("Trắc nghiệm · 5 câu");
    expect(SENT_COPY.what("note", null, 0)).toBe("Ghi chú");
    expect(SENT_COPY.what("deck", null, 3)).toBe("Bộ thẻ · 3 mục");
  });
});

describe("the words about taking back", () => {
  it("adds the taken-back count to the summary only when there is one", () => {
    expect(SENT_COPY.summary(2, 1, 0)).toBe("2 đang chờ · 1 đã thêm · 0 đã bỏ qua");
    expect(SENT_COPY.summary(2, 1, 0, 3)).toBe("2 đang chờ · 1 đã thêm · 0 đã bỏ qua · 3 đã thu hồi");
    expect(SENT_COPY.revoked(1)).toBe("Đã thu hồi 1 mục.");
    expect(SENT_COPY.revoked(4)).toBe("Đã thu hồi 4 mục.");
    expect(SENT_COPY.revokeAll(7)).toBe("Thu hồi 7 mục đang chờ");
  });
});
