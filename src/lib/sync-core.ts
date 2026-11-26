import { ApiClientError } from "@/lib/api/client";
import { withRetry } from "@/lib/sync-retry";
import { useUi } from "@/stores/ui-store";

/**
 * The part every synced list has in common (tasks, notes, habits): it watches a store, waits for a pause in the changes (so typing is
 * sent once, not per letter), asks the list what differs from what the server holds, and sends it one request after another.
 * What differs is known to the list itself (its `plan`); the server stays the truth: when it refuses something the person is told
 * why and the server's version comes back, and when it cannot be reached the change is kept and sent again later.
 */

const DEBOUNCE_MS = 600;
const RETRY_NETWORK_MS = 15_000;

/** One request, with what to do to the list's picture of the server before it (`apply`) and if it fails for good (`rollback`). */
export type Step = {
  /** Called just before the request is queued: the list notes that the server will hold this. */
  apply: () => void;
  run: () => Promise<void>;
  /** Called when the server could not be reached: the list forgets that it was sent, so it is planned again. */
  rollback: () => void;
};

export type SyncCoreOptions = {
  /** The server has been reached and agrees with the store; nothing is sent before. */
  isRemote: () => boolean;
  /** Calls `onChange` whenever the store's content changes. */
  subscribe: (onChange: () => void) => void;
  /** What has to be sent now. Must not change anything: empty means "in step". */
  plan: () => Step[];
  /** Something to wait for before planning (the tasks wait for the notes they link to). */
  before?: () => Promise<void>;
  /** No request is on its way any more. */
  onSettled?: () => void;
  messages: { offline: string; conflict: string };
};

export function createSyncCore(options: SyncCoreOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let chain: Promise<void> = Promise.resolve();
  let inflight = 0;
  let started = false;
  let informed = false;
  let resync: (() => void) | null = null;

  const schedule = (ms = DEBOUNCE_MS) => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), ms);
  };

  function fail(error: unknown, rollback: () => void) {
    const notify = useUi.getState().notify;
    if (error instanceof ApiClientError && (error.status === 0 || error.status >= 500)) {
      rollback();
      if (!informed) notify(options.messages.offline);
      informed = true;
      schedule(RETRY_NETWORK_MS);
      return;
    }
    const message = error instanceof ApiClientError ? (error.status === 409 && error.code === "conflict" ? options.messages.conflict : error.message) : "Không lưu được thay đổi.";
    notify(message);
    resync?.();
  }

  function enqueue(step: Step) {
    inflight++;
    chain = chain
      .then(() => withRetry(step.run))
      .then(() => void (informed = false))
      .catch((error: unknown) => fail(error, step.rollback))
      .finally(() => {
        inflight--;
        if (inflight === 0) options.onSettled?.();
      });
  }

  /** Sends what differs between the browser and the server now. */
  async function flush(): Promise<void> {
    if (!options.isRemote()) return;
    await options.before?.();
    if (!options.isRemote()) return;
    for (const step of options.plan()) {
      step.apply();
      enqueue(step);
    }
  }

  return {
    schedule,
    flush,
    /** Starts watching the store (once). */
    start() {
      if (started || typeof document === "undefined") return;
      started = true;
      options.subscribe(() => {
        if (options.isRemote()) schedule();
      });
      // leaving the page: send what is waiting now, not after the delay
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden" && options.isRemote()) void flush();
      });
    },
    /** Waits until what the browser changed has reached the server. */
    async settle() {
      if (!options.isRemote()) return;
      await flush();
      await chain;
    },
    /** True while the browser holds something the server does not. */
    unsynced: () => options.plan().length > 0,
    pending: () => inflight,
    /** The hook gives a way to fetch the server's list again (used after a refusal). */
    setResync(fn: (() => void) | null) {
      resync = fn;
    },
    /** For tests: stops the timers and forgets what was queued. */
    reset() {
      clearTimeout(timer);
      chain = Promise.resolve();
      inflight = 0;
      informed = false;
    },
  };
}

export type SyncCore = ReturnType<typeof createSyncCore>;

/** Splits what is sent in one import into calls the server accepts: at most `maxCount` items and about `maxChars` characters (its body limit is 256 KB). */
export function chunkBySize<T>(items: T[], maxCount = 100, maxChars = 180_000): T[][] {
  const out: T[][] = [];
  let cur: T[] = [];
  let size = 0;
  for (const item of items) {
    const n = JSON.stringify(item).length;
    if (cur.length && (cur.length >= maxCount || size + n > maxChars)) {
      out.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(item);
    size += n;
  }
  if (cur.length) out.push(cur);
  return out;
}
