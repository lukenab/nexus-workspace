/** Making cards with AI: the limits, and the words of what can go wrong. The key and the switches come from the environment (.env.example). */

/** How many cards or questions one run may make. */
export const AI_COUNTS = [5, 10, 20] as const;
/** The biggest document sent to the AI service (the file is sent inside the request). */
export const AI_DOC_MAX_BYTES = 10 * 1024 * 1024;
/** Pasted text, or a note: at least this much to make cards from, at most this much (characters). */
export const AI_TEXT_MIN = 40;
export const AI_TEXT_MAX = 30_000;
/** "Tập trung vào…" (a chapter, a topic). */
export const AI_FOCUS_MAX = 200;
export const AI_DECK_MAX_OUTPUT_TOKENS = 8192;
export const AI_EXPLAIN_MAX_OUTPUT_TOKENS = 1024;
/** One call to the service may take this long; it is tried once more when it is busy. */
export const AI_TIMEOUT_MS = 90_000;
export const AI_RETRY_AFTER_MS = 2000;
/** A page of a PDF or a slide is asked about by number. */
export const AI_PAGE_MAX = 5000;

const num = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return value !== undefined && value !== "" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};

export type AiEnv = {
  provider: "gemini" | "fake";
  apiKey: string;
  model: string;
  /** Times a person may make cards from a document per day. */
  dailyLimit: number;
  /** Times a person may ask for one card to be explained per day. */
  explainLimit: number;
  /** Tokens (in and out) all people together may use per month; 0 = no limit. */
  monthlyTokenBudget: number;
};

export const DEFAULT_MODEL = "gemini-3.5-flash-lite";

export function aiEnv(env: Record<string, string | undefined> = process.env): AiEnv {
  return {
    provider: env.AI_PROVIDER === "fake" ? "fake" : "gemini",
    // GEMINI_API_KEY is the name Google itself uses, so it works too
    apiKey: env.AI_API_KEY || env.GEMINI_API_KEY || "",
    model: env.AI_MODEL || DEFAULT_MODEL,
    dailyLimit: num(env.AI_DAILY_LIMIT, 10),
    explainLimit: num(env.AI_EXPLAIN_DAILY_LIMIT, 30),
    monthlyTokenBudget: num(env.AI_MONTHLY_TOKEN_BUDGET, 5_000_000),
  };
}

/** On, and the service can be called: AI_ENABLED=true and (a key, or the fake provider the tests use). */
export function aiEnabled(env: Record<string, string | undefined> = process.env): boolean {
  if (env.AI_ENABLED !== "true") return false;
  const e = aiEnv(env);
  return e.provider === "fake" || e.apiKey !== "";
}

/** The words for a run that failed (the code is what the job keeps). */
export const AI_ERRORS: Record<string, string> = {
  busy: "Dịch vụ AI đang bận. Hãy thử lại sau ít phút. Lượt của bạn không bị tính.",
  blocked: "Dịch vụ AI từ chối xử lý nội dung này. Hãy thử tài liệu hoặc phần khác. Lượt của bạn không bị tính.",
  unreadable: "Không đọc được nội dung của tài liệu (có thể là bản scan chỉ có ảnh). Lượt của bạn không bị tính.",
  too_few: "AI không tạo được đủ mục dùng được từ tài liệu này. Hãy thử số lượng ít hơn hoặc chọn phần khác. Lượt của bạn không bị tính.",
  budget: "Tính năng AI tạm nghỉ vì đã hết ngân sách của tháng này. Lượt của bạn không bị tính.",
  timeout: "Việc tạo bộ thẻ mất quá lâu và đã bị hủy. Lượt của bạn không bị tính.",
  document: "Không mở được tài liệu. Lượt của bạn không bị tính.",
  failed: "Không tạo được bộ thẻ. Hãy thử lại. Lượt của bạn không bị tính.",
};
export const aiErrorMessage = (code: string | null): string => AI_ERRORS[code ?? "failed"] ?? AI_ERRORS.failed;
