import { AiProviderError, type AiProvider, type AiRequest, type AiResponse } from "@/lib/ai/types";

/**
 * A provider that answers without calling anybody: the tests and the end-to-end runs use it (AI_PROVIDER=fake). It makes as many
 * cards as were asked for, named after the first words of the prompt, and costs a fixed number of tokens. A document that starts
 * with the word BLOCKME or BUSYME (as plain text) makes it fail like the real service would.
 */
export class FakeProvider implements AiProvider {
  readonly name = "fake";
  calls: AiRequest[] = [];

  async generate(req: AiRequest): Promise<AiResponse> {
    this.calls.push(req);
    const tokens = { in: 1200, out: 800 };
    const head = req.file ? new TextDecoder().decode(req.file.bytes.slice(0, 16)) : "";
    if (head.startsWith("BUSYME")) {
      throw new AiProviderError("busy");
    }
    if (head.startsWith("BLOCKME")) {
      throw new AiProviderError("blocked", tokens);
    }
    if (req.task === "explain") return { json: { explanation: "Đây là lời giải thích mẫu: nhớ ý chính rồi thử nói lại bằng lời của bạn.", tip: "Mẹo mẫu: gắn với một ví dụ quen thuộc." }, tokens: { in: 200, out: 100 } };
    const count = req.meta?.count ?? 5;
    const quiz = req.meta?.kind === "quiz";
    const items = Array.from({ length: count }, (_, i) =>
      quiz
        ? { q: `Câu hỏi mẫu số ${i + 1}?`, a: `Đáp án ${i + 1}A`, opts: [`Đáp án ${i + 1}A`, `Đáp án ${i + 1}B`, `Đáp án ${i + 1}C`, `Đáp án ${i + 1}D`], ans: 0, ex: `Giải thích mẫu ${i + 1}.`, src: `trang ${i + 1}` }
        : { q: `Thẻ mẫu số ${i + 1}: ý chính là gì?`, a: `Ý chính số ${i + 1} của tài liệu.`, src: `trang ${i + 1}` },
    );
    return { json: { title: "Bộ thẻ mẫu", items }, tokens };
  }
}
