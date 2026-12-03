import { describe, expect, it } from "vitest";
import { matchesSent } from "@/lib/sent-groups";
import { SENT_COPY } from "@/config/admin-sent";
import type { Outgoing } from "@/lib/shares-api";

const sent = (title: string, recipientName: string): Outgoing => ({ id: "1", recipientId: "r1", sourceId: null, respondedAt: null, kind: "deck", deckKind: "cards", title, recipientName, itemCount: 3, status: "pending", createdAt: "2026-12-01T00:00:00Z" });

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

describe("the words about taking back and the tally", () => {
  it("tells what became of it for the people, leaving out the states nobody is in", () => {
    expect(SENT_COPY.tally({ pending: 3, accepted: 8, declined: 1, revoked: 0 })).toBe("8 đã thêm · 3 đang chờ · 1 đã bỏ qua");
    expect(SENT_COPY.tally({ pending: 0, accepted: 2, declined: 0, revoked: 1 })).toBe("2 đã thêm · 1 đã thu hồi");
    expect(SENT_COPY.tally({ pending: 0, accepted: 0, declined: 0, revoked: 0 })).toBe("Chưa có ai");
  });
  it("says how many were taken back", () => {
    expect(SENT_COPY.revoked(1)).toBe("Đã thu hồi 1 mục.");
    expect(SENT_COPY.revoked(4)).toBe("Đã thu hồi 4 mục.");
    expect(SENT_COPY.revokeAll(7)).toBe("Thu hồi 7 mục đang chờ");
    expect(SENT_COPY.revokeDoc(3)).toBe("Thu hồi 3 đang chờ");
  });
});
