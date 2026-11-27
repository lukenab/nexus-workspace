import { AI_COPY } from "@/config/learn";
import { fetchJob, type DeckDraft } from "@/lib/ai-api";
import { ApiClientError } from "@/lib/api/client";

const POLL_MS = 2000;
const GIVE_UP_MS = 6 * 60 * 1000;

export type JobOutcome = { kind: "done"; draft: DeckDraft } | { kind: "failed"; message: string };

/**
 * Asks how a job is going every two seconds until it is done or failed (a network blip is just asked again, a job the server does
 * not know is failed, and after six minutes the person is told it took too long). Returns null when `stop.value` was set (the
 * dialog was closed), so nothing is shown to a window that is gone.
 */
export async function waitForJob(id: string, stop: { value: boolean }): Promise<JobOutcome | null> {
  const since = Date.now();
  while (!stop.value) {
    await new Promise((r) => setTimeout(r, POLL_MS));
    if (stop.value) return null;
    try {
      const { job } = await fetchJob(id);
      if (job.status === "done" && job.result) return { kind: "done", draft: job.result };
      if (job.status === "failed") return { kind: "failed", message: job.error?.message ?? AI_COPY.failed };
    } catch (e) {
      if (e instanceof ApiClientError && e.status === 404) return { kind: "failed", message: AI_COPY.failed };
    }
    if (Date.now() - since > GIVE_UP_MS) return { kind: "failed", message: AI_COPY.tooLong };
  }
  return null;
}
