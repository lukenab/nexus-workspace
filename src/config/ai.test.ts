import { describe, expect, it } from "vitest";
import { aiEnabled, aiEnv, DEFAULT_MODEL } from "@/config/ai";

describe("AI settings from the environment", () => {
  it("reads the key from AI_API_KEY, or from GEMINI_API_KEY (the name Google uses), the first winning", () => {
    expect(aiEnv({ AI_API_KEY: "a", GEMINI_API_KEY: "g" }).apiKey).toBe("a");
    expect(aiEnv({ GEMINI_API_KEY: "g" }).apiKey).toBe("g");
    expect(aiEnv({}).apiKey).toBe("");
  });
  it("has defaults: the cheap model, 10 and 30 uses a day, a budget of 5 million tokens", () => {
    expect(aiEnv({})).toMatchObject({ provider: "gemini", model: DEFAULT_MODEL, dailyLimit: 10, explainLimit: 30, monthlyTokenBudget: 5_000_000 });
    expect(aiEnv({ AI_DAILY_LIMIT: "3", AI_MONTHLY_TOKEN_BUDGET: "0", AI_MODEL: "m" })).toMatchObject({ dailyLimit: 3, monthlyTokenBudget: 0, model: "m" });
    expect(aiEnv({ AI_DAILY_LIMIT: "-4" }).dailyLimit).toBe(10);
  });
  it("is on only with AI_ENABLED=true and a key (or the fake provider)", () => {
    expect(aiEnabled({ GEMINI_API_KEY: "g" })).toBe(false);
    expect(aiEnabled({ AI_ENABLED: "true" })).toBe(false);
    expect(aiEnabled({ AI_ENABLED: "true", GEMINI_API_KEY: "g" })).toBe(true);
    expect(aiEnabled({ AI_ENABLED: "true", AI_PROVIDER: "fake" })).toBe(true);
  });
});
