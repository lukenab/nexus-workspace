/** Questions with two or more right answers (lib/quiz-run.ts `multi`): what the study screens say about them. */
export const MULTI_COPY = {
  choose: (need: number) => `Chọn ${need} đáp án`,
  chosen: (n: number, need: number) => `Đã chọn ${n}/${need}`,
  correctWere: (letters: string) => `Đáp án đúng: ${letters}.`,
  /** The sentence the deck editor and the import use for the number of right answers. */
  rightCount: (n: number) => `${n} đáp án đúng`,
  toggle: "Nhiều đáp án đúng",
  needTwo: "cần chọn ít nhất 2 đáp án đúng, hoặc tắt “Nhiều đáp án đúng”.",
} as const;
