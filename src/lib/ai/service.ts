import { AI_COUNTS, AI_DOC_MAX_BYTES, AI_TEXT_MAX, AI_TEXT_MIN, aiEnabled, aiEnv, aiErrorMessage } from "@/config/ai";
import { addTokens, createJob, endJob, getJob, giveAiConsent, hasAiConsent, releaseUse, reserveUse, spentThisMonth, startJob, STALE_JOB_MS, usedToday, type AiKind } from "@/db/repos/ai";
import { getDocumentKey } from "@/db/repos/learn";
import type { Db } from "@/db/types";
import { NotFoundError } from "@/db/errors";
import { ApiError } from "@/lib/api/errors";
import { buildDeckRequest, parseDeck, TooFewItems, type DeckAsk, type DeckDraft, type DeckSource } from "@/lib/ai/deck";
import { buildExplainRequest, parseExplain, type ExplainAsk } from "@/lib/ai/explain";
import { AiProviderError, type AiProvider } from "@/lib/ai/types";
import { captureError } from "@/lib/observability";
import { DOCUMENT_TYPES, getObjectStore, objectStoreConfigured, type ObjectStore } from "@/lib/object-store";

/**
 * The AI features as the routes use them: the rules (switched on, consent, monthly budget, daily limit, the document is the
 * person's and fits), then the work. Making cards is a job: it is created at once, finished in the background, and the browser
 * asks how it is going. A use is taken before the work and given back when the work fails, so only what succeeded counts.
 */

export type AiStatus = {
  enabled: boolean;
  /** Who the documents are sent to, in words, for the consent text. */
  provider: string;
  consent: boolean;
  deck: { limit: number; used: number };
  explain: { limit: number; used: number };
  maxBytes: number;
  counts: readonly number[];
};

export type JobView = { id: string; status: "queued" | "running" | "done" | "failed"; result?: DeckDraft; error?: { code: string; message: string } };

/** Cards are made from a document of the person's (`documentId`) or from text (pasted, or a note), never both. `name` is only a title for the text. */
export type StartInput = { documentId?: string; text?: string; name?: string; kind: "cards" | "quiz"; count: number; focus?: string; pages?: { from: number; to: number } };

/**
 * Where the document is read from: the bucket. The fake provider (tests and trying the screens) does not read the file, so without a
 * bucket it is given a store that hands over a few bytes instead of refusing.
 */
export function aiObjectStore(): ObjectStore {
  if (!objectStoreConfigured() && aiEnv().provider === "fake") {
    const none = async () => "";
    return { presignUpload: none, presignDownload: none, head: async () => null, remove: async () => {}, read: async () => new TextEncoder().encode("%PDF fake") };
  }
  return getObjectStore();
}

const ext = (key: string) => key.split(".").pop()?.toLowerCase() ?? "";
/** The type the AI service is told the document has, from the extension it was stored with. */
export const mimeOfKey = (key: string): string | null => DOCUMENT_TYPES[ext(key)]?.mime[0] ?? null;

export async function aiStatus(db: Db, userId: string): Promise<AiStatus> {
  const env = aiEnv();
  const enabled = aiEnabled();
  const [consent, used] = enabled ? await Promise.all([hasAiConsent(db, userId), usedToday(db, userId)]) : [false, { deck: 0, explain: 0 } as Record<AiKind, number>];
  return {
    enabled,
    provider: env.provider === "fake" ? "dịch vụ AI (bản thử)" : "Google (Gemini)",
    consent,
    deck: { limit: env.dailyLimit, used: used.deck },
    explain: { limit: env.explainLimit, used: used.explain },
    maxBytes: AI_DOC_MAX_BYTES,
    counts: AI_COUNTS,
  };
}

export async function consent(db: Db, userId: string): Promise<void> {
  if (!aiEnabled()) throw new ApiError("unavailable", "Tính năng AI chưa được bật.");
  await giveAiConsent(db, userId);
}

/** The rules that come before any work. Throws the error the person should see. */
async function ensureAllowed(db: Db, userId: string): Promise<void> {
  if (!aiEnabled()) throw new ApiError("unavailable", "Tính năng AI chưa được bật.");
  if (!(await hasAiConsent(db, userId))) throw new ApiError("ai_consent");
  const budget = aiEnv().monthlyTokenBudget;
  if (budget > 0 && (await spentThisMonth(db, userId)) >= budget) throw new ApiError("ai_budget");
}

async function take(db: Db, userId: string, kind: AiKind, limit: number): Promise<void> {
  if ((await reserveUse(db, userId, kind, limit)) === null) {
    throw new ApiError("ai_limit", limit === 0 ? "Tính năng này đang tắt." : `Bạn đã dùng hết ${limit} lượt hôm nay. Mai bạn sẽ có lượt mới.`);
  }
}

/**
 * Checks the source (a document of the person's, or some text) and makes the job. The work itself is `runDeckJob`, started by the
 * route after it has answered. The text of a pasted text or a note is not kept in the job: the route hands it to `runDeckJob` directly.
 */
export async function startDeckJob(db: Db, userId: string, input: StartInput): Promise<JobView> {
  await ensureAllowed(db, userId);
  if (input.text !== undefined) {
    const len = input.text.trim().length;
    if (len < AI_TEXT_MIN) throw new ApiError("ai_document", `Văn bản ngắn quá: cần ít nhất ${AI_TEXT_MIN} ký tự để tạo thẻ.`);
    if (len > AI_TEXT_MAX) throw new ApiError("ai_document", `Văn bản dài quá (tối đa ${AI_TEXT_MAX.toLocaleString("vi-VN")} ký tự). Hãy chọn một phần ngắn hơn hoặc dùng tài liệu.`);
  } else {
    const doc = input.documentId ? await getDocumentKey(db, userId, input.documentId) : null;
    if (!doc) throw new NotFoundError("document");
    if (doc.status !== "ready") throw new ApiError("ai_document", "Tài liệu chưa tải lên xong.");
    if (!mimeOfKey(doc.key)) throw new ApiError("ai_document", "Loại tài liệu này chưa dùng được để tạo thẻ.");
    if (doc.sizeBytes > AI_DOC_MAX_BYTES) throw new ApiError("ai_document", `Tài liệu lớn quá (${Math.ceil(doc.sizeBytes / 1024 / 1024)} MB). Tạo thẻ dùng được tài liệu tới ${AI_DOC_MAX_BYTES / 1024 / 1024} MB.`);
  }
  await take(db, userId, "deck", aiEnv().dailyLimit);
  const job = await createJob(db, userId, {
    ...(input.text !== undefined ? { source: "text", chars: input.text.trim().length, name: input.name ?? null } : { documentId: input.documentId }),
    kind: input.kind,
    count: input.count,
    focus: input.focus ?? null,
    pages: input.pages ?? null,
  });
  return { id: job.id, status: "queued" };
}

const PROVIDER_CODES = new Set(["busy", "blocked", "unreadable", "budget", "failed"]);

/** Does the work of a job and ends it, done or failed (a failed job gives its use back). Never throws. */
export async function runDeckJob(db: Db, store: ObjectStore, provider: AiProvider, userId: string, jobId: string, text?: string): Promise<void> {
  const fail = async (code: string) => {
    if (await endJob(db, userId, jobId, { status: "failed", errorCode: code })) await releaseUse(db, userId, "deck");
  };
  try {
    if (!(await startJob(db, userId, jobId))) return;
    const job = await getJob(db, userId, jobId);
    if (!job) return;
    const p = job.params as { documentId?: string; source?: string; name?: string | null; kind?: "cards" | "quiz"; count?: number; focus?: string | null; pages?: { from: number; to: number } | null };
    const ask: DeckAsk = { kind: p.kind === "quiz" ? "quiz" : "cards", count: p.count ?? 10, ...(p.focus ? { focus: p.focus } : {}), ...(p.pages ? { pages: p.pages } : {}) };
    let source: DeckSource;
    let fileTitle: string;
    if (p.source === "text") {
      // the text came with the request (it is not kept in the job); a job started elsewhere has none
      if (text === undefined) return void (await fail("document"));
      const name = (p.name ?? "").trim().slice(0, 80) || "Văn bản";
      source = { text: text.trim(), name };
      fileTitle = name;
    } else {
      const doc = p.documentId ? await getDocumentKey(db, userId, p.documentId) : null;
      const mime = doc ? mimeOfKey(doc.key) : null;
      if (!doc || !mime) return void (await fail("document"));
      let bytes: Uint8Array;
      try {
        bytes = await store.read(doc.key, AI_DOC_MAX_BYTES);
      } catch (error) {
        captureError(error, { where: "ai read document" });
        return void (await fail("document"));
      }
      source = { file: { mime, bytes }, name: doc.name };
      fileTitle = doc.name.replace(/\.[^./\\]+$/, "");
    }

    let response;
    try {
      response = await provider.generate(buildDeckRequest(ask, source));
    } catch (error) {
      if (error instanceof AiProviderError) {
        if (error.tokens) await addTokens(db, userId, "deck", error.tokens).catch(() => undefined);
        return void (await fail(PROVIDER_CODES.has(error.code) ? error.code : "failed"));
      }
      captureError(error, { where: "ai generate" });
      return void (await fail("failed"));
    }
    await addTokens(db, userId, "deck", response.tokens).catch((error) => captureError(error, { where: "ai tokens" }));

    let draft: DeckDraft;
    try {
      draft = parseDeck(response.json, ask, fileTitle);
    } catch (error) {
      if (error instanceof TooFewItems) return void (await fail("too_few"));
      throw error;
    }
    if (!(await endJob(db, userId, jobId, { status: "done", result: draft }))) {
      // the job was failed meanwhile (it took too long): its use was already given back
      return;
    }
  } catch (error) {
    captureError(error, { where: "ai job" });
    await fail("failed").catch(() => undefined);
  }
}

/** How a job is going. A job that has been running for too long was lost: it is failed and its use given back. null when it is not the person's. */
export async function jobView(db: Db, userId: string, id: string): Promise<JobView | null> {
  let job = await getJob(db, userId, id);
  if (!job) return null;
  if ((job.status === "queued" || job.status === "running") && Date.now() - Date.parse(job.updatedAt) > STALE_JOB_MS) {
    if (await endJob(db, userId, id, { status: "failed", errorCode: "timeout" })) await releaseUse(db, userId, "deck");
    job = (await getJob(db, userId, id)) ?? job;
  }
  if (job.status === "failed") return { id: job.id, status: "failed", error: { code: job.errorCode ?? "failed", message: aiErrorMessage(job.errorCode) } };
  if (job.status === "done") return { id: job.id, status: "done", result: job.result as DeckDraft };
  return { id: job.id, status: job.status };
}

/** One card explained. Takes a use of "explain" and gives it back when the service fails. */
export async function explainCard(db: Db, provider: AiProvider, userId: string, ask: ExplainAsk): Promise<{ explanation: string; tip?: string }> {
  await ensureAllowed(db, userId);
  await take(db, userId, "explain", aiEnv().explainLimit);
  try {
    const response = await provider.generate(buildExplainRequest(ask));
    await addTokens(db, userId, "explain", response.tokens).catch((error) => captureError(error, { where: "ai tokens" }));
    const parsed = parseExplain(response.json);
    if (!parsed) throw new AiProviderError("failed");
    return parsed;
  } catch (error) {
    await releaseUse(db, userId, "explain");
    if (error instanceof AiProviderError) {
      if (error.tokens) await addTokens(db, userId, "explain", error.tokens).catch(() => undefined);
      const message = error.code === "busy" ? "Dịch vụ AI đang bận. Hãy thử lại sau ít phút." : error.code === "blocked" ? "Dịch vụ AI từ chối giải thích thẻ này." : "Không giải thích được lúc này. Hãy thử lại.";
      throw new ApiError("unavailable", message);
    }
    captureError(error, { where: "ai explain" });
    throw new ApiError("unavailable", "Không giải thích được lúc này. Hãy thử lại.");
  }
}
