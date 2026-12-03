import { describe, expect, it } from "vitest";
import { barShares, filterSent, groupSent, totalCounts } from "@/lib/sent-groups";
import type { Outgoing } from "@/lib/shares-api";

let n = 0;
const share = (o: Partial<Outgoing> & { recipientId: string; recipientName: string; createdAt: string }): Outgoing => ({ id: `s${++n}`, sourceId: "doc1", kind: "deck", deckKind: "cards", title: "Giải tích", itemCount: 10, status: "pending", respondedAt: null, ...o });

describe("grouping what was sent by document", () => {
  const list: Outgoing[] = [
    share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-02T09:00:00Z", status: "accepted", respondedAt: "2026-12-02T10:00:00Z" }),
    share({ recipientId: "b", recipientName: "Bình", createdAt: "2026-12-02T09:00:01Z" }),
    share({ recipientId: "c", recipientName: "Chi", createdAt: "2026-12-02T09:00:02Z", status: "declined" }),
    share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-01T09:00:00Z", sourceId: "doc2", title: "Giải tích", itemCount: 4 }), // another deck with the same title
    share({ recipientId: "a", recipientName: "An", createdAt: "2026-11-01T09:00:00Z", sourceId: null, title: "Cũ" }), // made before the source was kept
    share({ recipientId: "b", recipientName: "Bình", createdAt: "2026-11-02T09:00:00Z", sourceId: null, title: "Cũ" }),
  ];

  it("makes one entry for each document, newest first, and tells two decks with one title apart", () => {
    const groups = groupSent(list);
    expect(groups.map((g) => [g.title, g.itemCount, g.people.length])).toEqual([["Giải tích", 10, 3], ["Giải tích", 4, 1], ["Cũ", 10, 2]]);
    expect(groups[0].lastAt).toBe("2026-12-02T09:00:02Z");
  });

  it("puts the people who have not answered first, and counts every state", () => {
    const [g] = groupSent(list);
    expect(g.people.map((p) => [p.name, p.status])).toEqual([["Bình", "pending"], ["An", "accepted"], ["Chi", "declined"]]);
    expect(g.counts).toEqual({ pending: 1, accepted: 1, declined: 1, revoked: 0 });
    expect(g.people[1].answeredAt).toBe("2026-12-02T10:00:00Z");
  });

  it("groups a share made before the source was kept by kind and title", () => {
    const old = groupSent(list).find((g) => g.title === "Cũ")!;
    expect(old.people.map((p) => p.name).sort()).toEqual(["An", "Bình"]);
  });

  it("joins what was sent before the source was kept to the document of that title sent since, when there is only one, so a deck is not on two lines", () => {
    const legacy = (recipientId: string, name: string, at: string) => share({ recipientId, recipientName: name, createdAt: at, sourceId: null, title: "Đề FE", itemCount: 50 });
    const sourced = (recipientId: string, name: string, at: string, sourceId = "deckFE") => share({ recipientId, recipientName: name, createdAt: at, sourceId, title: "Đề FE", itemCount: 50 });
    // 29 people before, 1 person after: one line of 30
    const old = Array.from({ length: 29 }, (_, i) => legacy(`p${i}`, `Người ${i}`, `2026-12-01T09:${String(i).padStart(2, "0")}:00Z`));
    const groups = groupSent([...old, sourced("new", "Mới", "2026-12-03T09:00:00Z")]);
    expect(groups).toHaveLength(1);
    expect(groups[0].people).toHaveLength(30);
    expect(groups[0].counts.pending).toBe(30);
    // somebody on both sides is one person, and waiting wins
    const both = groupSent([share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-01T09:00:00Z", sourceId: null, title: "Đề FE", status: "accepted" }), sourced("a", "An", "2026-12-03T09:00:00Z")]);
    expect(both).toHaveLength(1);
    expect(both[0].people).toHaveLength(1);
    expect(both[0].people[0].status).toBe("pending");
    // two decks with one title, both sent since: nothing says which the old ones were, so they keep a line of their own
    const ambiguous = groupSent([legacy("o", "Cũ", "2026-12-01T09:00:00Z"), sourced("a", "An", "2026-12-02T09:00:00Z", "deck1"), sourced("b", "Bình", "2026-12-03T09:00:00Z", "deck2")]);
    expect(ambiguous).toHaveLength(3);
    // another kind with the same title is another document
    const note = groupSent([legacy("o", "Cũ", "2026-12-01T09:00:00Z"), share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-02T09:00:00Z", sourceId: "n1", kind: "note", title: "Đề FE" })]);
    expect(note).toHaveLength(2);
  });

  it("gives a person one line: waiting wins over what became of an older send, and every waiting share is kept to be taken back", () => {
    const again = [
      share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-01T09:00:00Z", status: "accepted", respondedAt: "2026-12-01T10:00:00Z" }),
      share({ id: "p1", recipientId: "a", recipientName: "An", createdAt: "2026-12-02T09:00:00Z" }),
      share({ id: "p2", recipientId: "a", recipientName: "An", createdAt: "2026-12-03T09:00:00Z" }),
    ];
    const [g] = groupSent(again);
    expect(g.people).toHaveLength(1);
    expect(g.people[0]).toMatchObject({ status: "pending", id: "p2", pendingIds: ["p2", "p1"] });
    // sent again after turning it down: still the latest that counts, when none waits
    const [h] = groupSent([share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-01T09:00:00Z", status: "declined" }), share({ recipientId: "a", recipientName: "An", createdAt: "2026-12-02T09:00:00Z", status: "revoked" })]);
    expect(h.people[0].status).toBe("revoked");
  });
});

describe("filtering by words and by state", () => {
  const groups = groupSent([
    share({ recipientId: "a", recipientName: "Nguyễn An", createdAt: "2026-12-02T09:00:00Z", status: "accepted" }),
    share({ recipientId: "b", recipientName: "Trần Bình", createdAt: "2026-12-02T09:00:01Z" }),
    share({ recipientId: "b", recipientName: "Trần Bình", createdAt: "2026-12-02T09:00:02Z", sourceId: "doc2", title: "Đường găng", status: "declined" }),
  ]);

  it("keeps everybody of a document whose title matches, and only the people who match otherwise", () => {
    expect(filterSent(groups, { query: "giai tich" }).map((g) => g.people.length)).toEqual([2]);
    const byPerson = filterSent(groups, { query: "binh" });
    expect(byPerson.map((g) => [g.title, g.people.map((p) => p.name)])).toEqual([["Đường găng", ["Trần Bình"]], ["Giải tích", ["Trần Bình"]]]);
    expect(filterSent(groups, { query: "ĐƯỜNG" })).toHaveLength(1);
    expect(filterSent(groups, { query: "không có ai" })).toEqual([]);
  });

  it("lists, for a chosen state, only the people in it and drops a document nobody is left in", () => {
    const waiting = filterSent(groups, { status: "pending" });
    expect(waiting).toHaveLength(1);
    expect(waiting[0].people.map((p) => p.name)).toEqual(["Trần Bình"]);
    expect(waiting[0].counts).toEqual({ pending: 1, accepted: 0, declined: 0, revoked: 0 });
    expect(filterSent(groups, { status: "revoked" })).toEqual([]);
  });

  it("counts the people in each state across the documents", () => {
    expect(totalCounts(groups)).toEqual({ pending: 1, accepted: 1, declined: 1, revoked: 0 });
  });
});

describe("the bar of a document", () => {
  it("shares the bar between added, waiting and turned down, leaving out what was taken back", () => {
    expect(barShares({ pending: 1, accepted: 2, declined: 1, revoked: 5 })).toEqual({ pending: 25, accepted: 50, declined: 25 });
    expect(barShares({ pending: 0, accepted: 0, declined: 0, revoked: 3 })).toEqual({ pending: 0, accepted: 0, declined: 0 });
  });
});
