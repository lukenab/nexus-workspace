import { describe, expect, it } from "vitest";
import { answerIndex, detectFormat, extractJson, detectSeparators, fromMcText, MAX_IMPORT_ITEMS, parseImport, splitRecords, withoutRepeats } from "@/lib/deck-import";

describe("what shape the text has", () => {
  it("recognises JSON, multiple-choice text, and everything else as terms and definitions", () => {
    expect(detectFormat('{"items":[]}')).toBe("json");
    expect(detectFormat('[{"q":"a","a":"b"}]')).toBe("json");
    expect(detectFormat("{broken")).toBe("delimited");
    expect(detectFormat("Câu hỏi?\nA. một\nB. hai\nC. ba")).toBe("mc");
    expect(detectFormat("apple\ttáo\nbanana\tchuối")).toBe("delimited");
  });
  it("starts from a tab, then '::', then a comma between a term and its definition, and a new line (or ';' on one line) between cards", () => {
    expect(detectSeparators("a\tb\nc\td")).toEqual({ between: "\t", rows: "\n" });
    expect(detectSeparators("a::b\nc::d")).toEqual({ between: "::", rows: "\n" });
    expect(detectSeparators("a,b\nc,d")).toEqual({ between: ",", rows: "\n" });
    expect(detectSeparators("a\tb;c\td")).toEqual({ between: "\t", rows: ";" });
  });
});

describe("terms and definitions, the way Quizlet reads them", () => {
  it("reads a tab between and a new line after, skipping blank lines and Windows line ends", () => {
    const r = parseImport("apple\ttáo\r\n\r\nbanana\tchuối\r\n");
    expect(r.format).toBe("delimited");
    expect(r.kind).toBe("cards");
    expect(r.items).toEqual([{ q: "apple", a: "táo" }, { q: "banana", a: "chuối" }]);
    expect(r.skipped).toBe(0);
  });
  it("uses the separators it is told to: a comma and a semicolon, or anything custom", () => {
    expect(parseImport("a,b;c,d", { between: ",", rows: ";" }).items).toEqual([{ q: "a", a: "b" }, { q: "c", a: "d" }]);
    expect(parseImport("one => 1\ntwo => 2", { between: " => ", rows: "\n" }).items.map((i) => i.a)).toEqual(["1", "2"]);
    expect(parseImport("x - y | z - w", { between: " - ", rows: " | " }).items).toEqual([{ q: "x", a: "y" }, { q: "z", a: "w" }]);
  });
  it("keeps the rest of the line as the definition when it holds the separator again", () => {
    expect(parseImport("kết quả, tốt nhất, hay nhất\nb, c", { between: ",", rows: "\n" }).items[0]).toEqual({ q: "kết quả", a: "tốt nhất, hay nhất" });
  });
  it("counts the lines it could not use (no definition), and leaves them out", () => {
    const r = parseImport("one\ttwo\nlonely line\nthree\tfour");
    expect(r.items).toHaveLength(2);
    expect(r.skipped).toBe(1);
  });
  it("reads fields in double quotes as Excel and Google Sheets write them: separators, line breaks and quotes inside", () => {
    const r = parseImport('"gạch ngang, phẩy"\t"dòng 1\ndòng 2"\n"nói ""xin chào"""\tHello');
    expect(r.items).toEqual([{ q: "gạch ngang, phẩy", a: "dòng 1\ndòng 2" }, { q: 'nói "xin chào"', a: "Hello" }]);
  });
  it("keeps the line breaks of a definition but not the stray spaces, and takes out control characters", () => {
    expect(parseImport("a\t  hai   dòng \n").items[0].a).toBe("hai dòng");
    expect(parseImport("a\tb\u0000c").items[0].a).toBe("bc");
  });
  it("takes at most 500 cards and says it left some out", () => {
    const text = Array.from({ length: 520 }, (_, i) => `q${i}\ta${i}`).join("\n");
    const r = parseImport(text);
    expect(r.items).toHaveLength(MAX_IMPORT_ITEMS);
    expect(r.truncated).toBe(true);
  });
  it("gives nothing for empty text", () => {
    expect(parseImport("   \n ")).toMatchObject({ items: [], skipped: 0 });
  });
  it("splits records on its own, tolerating a last line without a newline", () => {
    expect(splitRecords("a\tb\nc\td", "\t", "\n")).toEqual([["a", "b"], ["c", "d"]]);
    expect(splitRecords("a;b;", ";", "\n")).toEqual([["a", "b", ""]]);
  });
});

describe("a table with a header row (CSV, TSV, a copy from a sheet)", () => {
  it("reads question and answer columns, whatever order and in English or Vietnamese, with an explanation column", () => {
    const r = parseImport("Đáp án,Câu hỏi,Giải thích\nParis,Thủ đô của Pháp?,Vì thế\nRome,Thủ đô của Ý?,", { between: ",", rows: "\n" });
    expect(r.kind).toBe("cards");
    expect(r.items).toEqual([{ q: "Thủ đô của Pháp?", a: "Paris", ex: "Vì thế" }, { q: "Thủ đô của Ý?", a: "Rome" }]);
  });
  it("turns question, A, B, C, D and correct into a quiz: the answer may be a letter, a number or the text of the option", () => {
    const csv = ["question,A,B,C,D,correct,explanation", "2+2?,3,4,5,6,B,Cộng", "3+3?,5,6,7,8,2,", "Màu của trời?,Đỏ,Xanh,Vàng,Tím,Xanh,", "Hỏng?,1,2,3,4,Z,"].join("\n");
    const r = parseImport(csv, { between: ",", rows: "\n" });
    expect(r.kind).toBe("quiz");
    expect(r.items.map((i) => [i.q, i.ans, i.a])).toEqual([["2+2?", 1, "4"], ["3+3?", 1, "6"], ["Màu của trời?", 1, "Xanh"]]);
    expect(r.items[0].ex).toBe("Cộng");
    expect(r.skipped).toBe(1);
  });
  it("accepts 'option 1 … option 4' columns and fewer options when a cell is empty", () => {
    const r = parseImport("question\toption 1\toption 2\toption 3\tcorrect\nQ?\tx\ty\t\t2", {});
    expect(r.kind).toBe("quiz");
    expect(r.items[0]).toMatchObject({ opts: ["x", "y"], ans: 1 });
  });
  it("finds the answer designator", () => {
    expect(answerIndex("c", ["a", "b", "c"])).toBe(2);
    expect(answerIndex("3", ["a", "b", "c"])).toBe(2);
    expect(answerIndex("B", ["a", "b"])).toBe(1);
    expect(answerIndex("same", ["x", "SAME"])).toBe(1);
    expect(answerIndex("nope", ["x"])).toBe(-1);
  });
});

describe("multiple-choice text (a question, A. B. C. D., the right one marked)", () => {
  const text = ["Câu 1: Thủ đô của Pháp là gì?", "A. Rome", "B. Paris *", "C. Lyon", "D. Nice", "Giải thích: Paris là thủ đô.", "", "2. Hai cộng hai?", "A. 3", "B. 4", "C. 5", "Đáp án: B", "", "3) Không có đáp án đúng?", "A. x", "B. y"].join("\n");
  it("reads questions with options, a * mark or an 'Đáp án:' line, and an explanation, skipping a question that has no right answer", () => {
    const r = parseImport(text);
    expect(r.format).toBe("mc");
    expect(r.kind).toBe("quiz");
    expect(r.items).toEqual([
      { q: "Thủ đô của Pháp là gì?", a: "Paris", opts: ["Rome", "Paris", "Lyon", "Nice"], ans: 1, ex: "Paris là thủ đô." },
      { q: "Hai cộng hai?", a: "4", opts: ["3", "4", "5"], ans: 1 },
    ]);
    expect(r.skipped).toBe(1);
  });
  it("also takes a question straight after the options of the one before (no blank line), a leading * and (đúng)", () => {
    const r = fromMcText(["Q1?", "A. a", "*B. b", "C. c", "Q2?", "A. a2 (đúng)", "B. b2"].join("\n"));
    expect(r.items.map((i) => [i.q, i.ans])).toEqual([["Q1?", 1], ["Q2?", 0]]);
  });
});

describe("JSON", () => {
  it("reads the deck the AI makes, with its title", () => {
    const r = parseImport(JSON.stringify({ title: "Design Pattern", kind: "quiz", items: [{ q: "Singleton?", opts: ["a", "b", "c", "d"], ans: 1, ex: "vì", src: "trang 3" }] }));
    expect(r).toMatchObject({ format: "json", kind: "quiz", title: "Design Pattern" });
    expect(r.items).toEqual([{ q: "Singleton?", a: "b", opts: ["a", "b", "c", "d"], ans: 1, ex: "vì", src: "trang 3" }]);
  });
  it("reads a bare array of cards and other names for the fields", () => {
    const r = parseImport(JSON.stringify([{ term: "dog", definition: "chó" }, { question: "cat", answer: "mèo", explanation: "ghi chú" }, { term: "x" }]));
    expect(r.kind).toBe("cards");
    expect(r.items).toEqual([{ q: "dog", a: "chó" }, { q: "cat", a: "mèo", ex: "ghi chú" }]);
    expect(r.skipped).toBe(1);
  });
  it("makes a quiz when the items have options, and reads the answer as an index, a letter or the text", () => {
    const r = parseImport(JSON.stringify({ items: [{ q: "a?", options: ["x", "y"], correct: "B" }, { q: "b?", options: ["x", "y"], answer: "x" }, { q: "c?", options: ["x", "y"], ans: 5 }] }));
    expect(r.kind).toBe("quiz");
    expect(r.items.map((i) => i.ans)).toEqual([1, 0]);
    expect(r.skipped).toBe(1);
  });
  it("says what is wrong instead of guessing", () => {
    expect(parseImport('{"nothing":true}').error).toContain("danh sách");
    expect(parseImport('{"nothing":true}').items).toEqual([]);
  });
});

describe("the same card twice", () => {
  const card = (q: string, a: string) => ({ q, a });
  it("keeps the first and counts the ones left out, in the same order", () => {
    const r = withoutRepeats([card("dog", "chó"), card("cat", "mèo"), card("dog", "chó"), card("dog", "chó")]);
    expect(r.items).toEqual([card("dog", "chó"), card("cat", "mèo")]);
    expect(r.repeated).toBe(2);
  });
  it("does not mind capitals or spaces", () => {
    expect(withoutRepeats([card("Dog ", "Chó"), card("dog", "chó")]).repeated).toBe(1);
    expect(withoutRepeats([card("a  b", "x"), card("a b", "x")]).repeated).toBe(1);
  });
  it("a term with another definition is not a repeat", () => {
    const r = withoutRepeats([card("bank", "ngân hàng"), card("bank", "bờ sông")]);
    expect(r.repeated).toBe(0);
    expect(r.items).toHaveLength(2);
  });
  it("a question that comes again with the same right answer is a repeat, with another right answer it is not", () => {
    const q = (ans: number) => ({ q: "Singleton?", a: ["x", "y"][ans], opts: ["x", "y"], ans });
    expect(withoutRepeats([q(0), q(0)]).repeated).toBe(1);
    expect(withoutRepeats([q(0), q(1)]).repeated).toBe(0);
  });
  it("finds them in what was read from text", () => {
    const r = parseImport(["apple", "banana", "apple"].map((w, i) => `${w}\t${["táo", "chuối", "táo"][i]}`).join("\n"));
    expect(r.items).toHaveLength(3);
    expect(withoutRepeats(r.items)).toMatchObject({ repeated: 1 });
  });
  it("nothing repeated, nothing left out", () => {
    expect(withoutRepeats([])).toEqual({ items: [], repeated: 0 });
  });
});

const QUIZ_JSON = {
  title: "Design Pattern",
  kind: "quiz",
  items: [
    { q: "Singleton đảm bảo điều gì?", opts: ["Một thể hiện duy nhất", "Nhiều thể hiện", "Không có thể hiện", "Thể hiện tạm"], ans: 0, ex: "Chỉ một thể hiện." },
    { q: "Pattern nào tạo đối tượng?", opts: ["Observer", "Factory", "Adapter", "Proxy"], ans: 1 },
  ],
};
const CARDS_JSON = { title: "Từ vựng", kind: "cards", items: [{ q: "absorb (v.)", a: "hấp thụ" }, { q: "abstract (adj.)", a: "trừu tượng", ex: "ghi chú" }] };

describe("JSON from a chatbot", () => {
  it("reads a quiz file and a cards file by itself", () => {
    const quiz = parseImport(JSON.stringify(QUIZ_JSON));
    expect(quiz.format).toBe("json");
    expect(quiz.kind).toBe("quiz");
    expect(quiz.problems).toEqual([]);
    expect(quiz.items.map((i) => i.ans)).toEqual([0, 1]);
    expect(quiz.title).toBe("Design Pattern");
    const cards = parseImport(JSON.stringify(CARDS_JSON));
    expect(cards.kind).toBe("cards");
    expect(cards.items).toHaveLength(2);
    expect(cards.problems).toEqual([]);
  });
  it("finds the object inside a ``` block, or between a few words before and after it", () => {
    const fenced = "```json\n" + JSON.stringify(CARDS_JSON, null, 2) + "\n```";
    expect(parseImport(fenced).items).toHaveLength(2);
    expect(parseImport(fenced).format).toBe("json");
    const talk = "Đây là bộ thẻ của bạn { rất gọn }:\n" + JSON.stringify(QUIZ_JSON) + "\nChúc bạn học tốt! [1]";
    const r = parseImport(talk);
    expect(r.format).toBe("json");
    expect(r.kind).toBe("quiz");
    expect(r.items).toHaveLength(2);
  });
  it("keeps braces and quotes inside strings from ending the object early", () => {
    const tricky = { kind: "cards", items: [{ q: 'Ký hiệu "}" là gì?', a: "đóng ngoặc {nhọn} \\ ]" }] };
    const r = parseImport("Kết quả:\n```\n" + JSON.stringify(tricky) + "\n```");
    expect(r.items).toEqual([{ q: 'Ký hiệu "}" là gì?', a: "đóng ngoặc {nhọn} \\ ]" }]);
  });
  it("does not take a bracket in ordinary text for JSON", () => {
    expect(extractJson("[1] apple\ttáo")).toBeNull();
    expect(detectFormat("[1] apple\ttáo\n[2] pear\tlê")).toBe("delimited");
    expect(extractJson("không có gì ở đây")).toBeNull();
  });
  it("says which item is wrong, in Vietnamese", () => {
    const bad = {
      kind: "quiz",
      items: [
        { q: "ok", opts: ["a", "b"], ans: 1 },
        { opts: ["a", "b"], ans: 0 },
        { q: "ít lựa chọn", opts: ["a"], ans: 0 },
        { q: "ans ngoài phạm vi", opts: ["a", "b", "c", "d"], ans: 4 },
        { q: "thiếu ans", opts: ["a", "b"] },
        { q: "hai lựa chọn giống nhau", opts: ["a", "A"], ans: 0 },
      ],
    };
    const r = parseImport(JSON.stringify(bad));
    expect(r.items).toHaveLength(1);
    expect(r.problems).toEqual([
      'Mục 2: thiếu "q" (câu hỏi).',
      'Mục 3: "opts" có ít hơn 2 lựa chọn (hiện có 1).',
      'Mục 4: "ans" là 4, ngoài phạm vi: có 4 lựa chọn nên "ans" chỉ từ 0 đến 3.',
      'Mục 5: thiếu "ans" (vị trí đáp án đúng, đếm từ 0).',
      "Mục 6: có hai lựa chọn giống nhau trong “opts”.",
    ]);
  });
  it("asks for the term and the definition of a card", () => {
    const r = parseImport(JSON.stringify({ kind: "cards", items: [{ q: "x" }, { a: "y" }] }));
    expect(r.problems).toEqual(['Mục 1: thiếu "a" (định nghĩa).', 'Mục 2: thiếu "q" (thuật ngữ).']);
  });
  it("checks a list of answers: out of range, the same place twice, no multi flag", () => {
    const item = (extra: object) => parseImport(JSON.stringify({ kind: "quiz", items: [{ q: "q", opts: ["a", "b", "c", "d"], ...extra }] })).problems[0];
    expect(item({ multi: true, ans: [0, 5] })).toContain("ngoài phạm vi (5)");
    expect(item({ multi: true, ans: [1, 1] })).toContain("trùng nhau (1)");
    expect(item({ ans: [0, 2] })).toContain('thiếu "multi": true');
    expect(item({ multi: true, ans: 1 })).toContain("phải là một mảng");
  });
});
