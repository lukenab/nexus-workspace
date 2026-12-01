import { describe, expect, it } from "vitest";
import { FLASHCARD_PROMPT, QUIZ_PROMPT } from "@/config/learn";
import { detectFormat, fromJson, fromMcText, parseImport } from "@/lib/deck-import";

const opts = ["Time", "Scope", "Cost", "Fun"];

describe("importing questions with several right answers", () => {
  it("reads JSON with multi:true and a list in ans", () => {
    const r = fromJson(JSON.stringify({ kind: "quiz", items: [{ q: "Chọn 2 đáp án", multi: true, opts, ans: [2, 0], ex: "vì" }, { q: "Một", opts, ans: 3 }] }));
    expect(r.problems).toEqual([]);
    expect(r.items[0]).toMatchObject({ opts, ans: 0, multi: [0, 2], a: "Time; Cost" });
    expect(r.items[1]).toMatchObject({ ans: 3, a: "Fun" });
    expect(r.items[1].multi).toBeUndefined();
  });
  it("still names what is wrong with a list", () => {
    expect(fromJson(JSON.stringify({ kind: "quiz", items: [{ q: "x", multi: true, opts, ans: [0, 7] }] })).problems[0]).toContain("ngoài phạm vi");
    expect(fromJson(JSON.stringify({ kind: "quiz", items: [{ q: "x", opts, ans: [0, 1] }] })).problems[0]).toContain("multi");
  });
  it("reads two marks, or an 'Đáp án: B, D' line, in multiple-choice text", () => {
    const marked = fromMcText("Chọn 2?\nA. một *\nB. hai\nC. ba *\nD. bốn");
    expect(marked.items[0]).toMatchObject({ ans: 0, multi: [0, 2] });
    const lined = fromMcText("Chọn 2?\nA. một\nB. hai\nC. ba\nD. bốn\nĐáp án: B và D");
    expect(lined.items[0]).toMatchObject({ ans: 1, multi: [1, 3] });
    expect(fromMcText("Chọn?\nA. một\nB. hai\nĐáp án: A, B").items[0].multi).toEqual([0, 1]);
  });
  it("an 'Đáp án: B' line is still one right answer, and its text after it is not read as a list", () => {
    const one = fromMcText("Câu?\nA. a\nB. b\nC. c\nĐáp án: B. b");
    expect(one.items[0]).toMatchObject({ ans: 1 });
    expect(one.items[0].multi).toBeUndefined();
    expect(fromMcText("Câu?\nA. a\nB. b\nAnswer: Bad").items[0]?.ans).toBeUndefined(); // not an answer line: nothing marks a right one
  });
  it("goes through parseImport the same way", () => {
    const r = parseImport(JSON.stringify([{ q: "x", multi: true, opts, ans: [1, 2] }]));
    expect(r.items[0]).toMatchObject({ multi: [1, 2] });
  });
});

describe("the prompts for the chatbot and what the import reads", () => {
  const line = (p: string, start: string) => p.split("\n").find((l) => l.startsWith(start))!;
  it("the mould of each prompt is JSON the import takes", () => {
    const cards = parseImport(line(FLASHCARD_PROMPT, '{"title"'));
    expect([cards.format, cards.kind, cards.items.length, cards.problems]).toEqual(["json", "cards", 1, []]);
    const quiz = parseImport(line(QUIZ_PROMPT, '{"title"'));
    expect([quiz.format, quiz.kind, quiz.items.length, quiz.problems]).toEqual(["json", "quiz", 1, []]);
  });
  it("the quiz prompt gives an example of several right answers that the import takes, and asks for them when the exam says so", () => {
    const example = QUIZ_PROMPT.match(/Ví dụ: (\{.*\})\. Chỉ làm vậy/)?.[1];
    expect(example).toBeTruthy();
    const r = fromJson(JSON.stringify({ kind: "quiz", items: [JSON.parse(example!)] }));
    expect(r.problems).toEqual([]);
    expect(r.items[0].multi).toEqual([0, 2]);
    expect(QUIZ_PROMPT).toContain("Choose two");
    expect(QUIZ_PROMPT).not.toContain("trừ khi tôi yêu cầu");
  });
  it("neither prompt cuts a ready exam or list to 20", () => {
    expect(QUIZ_PROMPT).toContain("chuyển TẤT CẢ câu");
    expect(FLASHCARD_PROMPT).toContain("chuyển TẤT CẢ");
  });
});

describe("what chatbots get wrong in ans", () => {
  const one = (extra: object, o = ["a", "b", "c", "d"]) => fromJson(JSON.stringify({ kind: "quiz", items: [{ q: "q", opts: o, ...extra }] }));
  it("a number in a string counts from 0, like the number (it used to be read from 1)", () => {
    expect(one({ ans: "2" }).items[0].ans).toBe(2);
    expect(one({ ans: 2 }).items[0].ans).toBe(2);
  });
  it("a letter, alone or in a list, is that option", () => {
    expect(one({ ans: "c" }).items[0].ans).toBe(2);
    expect(one({ multi: true, ans: ["A", "C"] }).items[0]).toMatchObject({ ans: 0, multi: [0, 2] });
    expect(one({ multi: true, ans: ["1", "3"] }).items[0].multi).toEqual([1, 3]);
  });
  it("the text of an option still works", () => {
    expect(one({ answer: "Beta" }, ["Alpha", "Beta"]).items[0].ans).toBe(1);
  });
  it("more than six options is said so", () => {
    expect(one({ ans: 0 }, ["1", "2", "3", "4", "5", "6", "7"]).problems[0]).toContain("tối đa 6");
  });
});

describe("JSON that is broken is an error, not a card", () => {
  it("cut off by the chatbot, or with a comma too many", () => {
    for (const text of ['{"kind":"quiz","items":[{"q":"x","opts":["a","b"],"ans":0},]}', '{"kind":"cards","items":[{"q":"a","a":"b"},{"q":"c"', '```json\n{"items":[{"q":"a"']) {
      const r = parseImport(text);
      expect([detectFormat(text), r.items.length, r.error]).toEqual(["json", 0, expect.stringContaining("Không đọc được JSON")]);
    }
  });
  it("text with a bracket or a brace that is not JSON is still terms and definitions", () => {
    expect(detectFormat("[1] apple\ttáo\n[2] pear\tlê")).toBe("delimited");
    expect(detectFormat("{noun} apple\ttáo")).toBe("delimited");
  });
});
