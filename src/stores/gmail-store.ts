import { create } from "zustand";
import { GMAIL_AUTO_MS, GMAIL_FIRST_TAKE, GMAIL_MESSAGES, GMAIL_MORE_TAKE, GMAIL_RUN_MS } from "@/config/gmail";
import { SAMPLE_EMAILS } from "@/data/sample-emails";
import { formatReceived } from "@/lib/gmail/note";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";
import type { GmailItem } from "@/types/gmail";

/**
 * Gmail in Hộp thư, in two modes.
 * - live: the server is set up for Gmail (<html data-gmail="on">). The store talks to /api/gmail/*; the server owns the
 *   connection, the token and the emails, and the app only shows what it returns.
 * - preview: otherwise. Connecting and syncing are simulated with sample emails and nothing is kept between reloads.
 * Saved emails also become notes in the notes store, which for now lives in the browser (the same text the server saved).
 */
type GmailState = {
  /** The first answer (live) or the first look (preview) has arrived; nothing is drawn before that. */
  loaded: boolean;
  /** Talking to the real Gmail (set when the store first loads). */
  live: boolean;
  connected: boolean;
  /** `reauth`: the person has to connect again. */
  status: "active" | "reauth" | null;
  /** A sync is running. */
  busy: boolean;
  /** When the last sync finished (ms), 0 = never. */
  lastSyncAt: number;
  /** The connected Gmail address (live), for the link that opens a message in the right account. */
  googleEmail: string | null;
  /** Preview only: how many sample emails have "arrived". */
  seen: number;
  /** Emails waiting to be looked at. */
  inbox: GmailItem[];
};

type GmailActions = {
  connect: () => void;
  /** "Đồng bộ ngay" (ignored while a sync is running). */
  sync: () => void;
  /** Runs when Hộp thư opens. Live: loads the state and asks the server to sync (it decides if one is due). Preview: syncs when old enough. */
  autoSync: () => void;
  /** Runs when Cài đặt opens: live, loads the connection state without syncing; preview, nothing to load. */
  refresh: () => void;
  /** Keeps the notes that were saved; drops the connection and the emails still waiting. */
  disconnect: () => void;
  skip: (id: string) => void;
  /** Turns an email into a note in Hộp thư and removes it from the waiting list. */
  save: (id: string) => void;
};

const INITIAL: GmailState = { loaded: false, live: false, connected: false, status: null, busy: false, lastSyncAt: 0, googleEmail: null, seen: 0, inbox: [] };

export const isLive = () => typeof document !== "undefined" && document.documentElement.dataset.gmail === "on";

/* ---------- the API ---------- */

type ItemDto = { id: string; messageId?: string; from: string; subject: string; snippet: string; receivedAt: string };
type StateDto = { connected: boolean; status: "active" | "reauth" | null; googleEmail?: string | null; lastSyncAt: string | null; items: ItemDto[] };
type SyncDto = { outcome: "synced" | "skipped" | "not_connected" | "reauth" | "rate_limited" | "unavailable"; added: number; state: StateDto };

const toItem = (i: ItemDto): GmailItem => ({ id: i.id, messageId: i.messageId, from: i.from, subject: i.subject, snippet: i.snippet, time: formatReceived(new Date(i.receivedAt), new Date()) });

/** One call to our own API. `data` is null when the answer is not JSON; `status` 0 means the network failed. */
async function api<T>(path: string, method: "GET" | "POST" = "GET"): Promise<{ status: number; data: T | null }> {
  try {
    const res = await fetch(path, { method, headers: { Accept: "application/json" }, cache: "no-store" });
    return { status: res.status, data: (await res.json().catch(() => null)) as T | null };
  } catch {
    return { status: 0, data: null };
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
let loading = false;

export const useGmail = create<GmailState & GmailActions>()((set, get) => {
  const notify = (message: string) => useUi.getState().notify(message);
  const fromServer = (s: StateDto): Partial<GmailState> => ({
    loaded: true,
    connected: s.connected,
    status: s.status,
    googleEmail: s.googleEmail ?? null,
    lastSyncAt: s.lastSyncAt ? Date.parse(s.lastSyncAt) : 0,
    inbox: s.items.map(toItem),
  });

  /** After a failed call: 401 means the session has no person id yet (signed in before the database was set up). */
  const explain = (status: number) => notify(status === 401 ? GMAIL_MESSAGES.signInAgain : GMAIL_MESSAGES.tryAgain);

  /* ----- live ----- */

  const liveSync = async (auto: boolean) => {
    if (!auto) set({ busy: true });
    const { status, data } = await api<SyncDto>(`/api/gmail/sync${auto ? "?auto=1" : ""}`, "POST");
    set({ busy: false });
    if (!data?.state) return auto ? undefined : explain(status);
    set(fromServer(data.state));
    switch (data.outcome) {
      case "synced":
        if (data.added > 0) notify(GMAIL_MESSAGES.more(data.added));
        else if (!auto) notify(GMAIL_MESSAGES.none);
        break;
      case "rate_limited":
        if (!auto) notify(GMAIL_MESSAGES.wait);
        break;
      case "unavailable":
        notify(GMAIL_MESSAGES.unavailable);
        break;
      case "reauth":
        notify(GMAIL_MESSAGES.reauth);
        break;
    }
  };

  const liveLoad = async (withSync: boolean) => {
    if (loading) return;
    loading = true;
    try {
      const { status, data } = await api<StateDto>("/api/gmail");
      if (!data || status !== 200) {
        set({ loaded: true });
        if (status === 401) explain(status);
        return;
      }
      set(fromServer(data));
      if (withSync && data.connected && data.status === "active") await liveSync(true);
    } finally {
      loading = false;
    }
  };

  /* ----- preview ----- */

  /** One simulated sync: the first brings 10 emails, the next ones 2 each, until the samples run out. */
  const run = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const s = get();
      if (!s.connected) return;
      const take = s.seen === 0 ? GMAIL_FIRST_TAKE : GMAIL_MORE_TAKE;
      const fresh = SAMPLE_EMAILS.slice(s.seen, s.seen + take);
      set({ busy: false, status: "active", seen: s.seen + fresh.length, lastSyncAt: Date.now(), inbox: [...s.inbox, ...fresh] });
      notify(!fresh.length ? GMAIL_MESSAGES.none : s.seen === 0 ? GMAIL_MESSAGES.first : GMAIL_MESSAGES.more(fresh.length));
    }, GMAIL_RUN_MS);
  };

  /** Removes an email from the waiting list now; `restore()` puts it back where it was (for when the server refuses). */
  const take = (id: string) => {
    const before = get().inbox;
    const index = before.findIndex((m) => m.id === id);
    const item = before[index];
    if (item) set({ inbox: before.filter((m) => m.id !== id) });
    return {
      restore: () => {
        if (!item) return;
        set((s) => (s.inbox.some((m) => m.id === id) ? s : { inbox: [...s.inbox.slice(0, index), item, ...s.inbox.slice(index)] }));
      },
    };
  };

  return {
    ...INITIAL,

    connect: () => {
      if (isLive()) {
        // A full page load, not a client navigation: the route answers with a redirect to Google, and the person comes back to /note.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- an API route that redirects to Google, not a page
        window.location.href = "/api/gmail/connect";
        return;
      }
      if (get().connected) return;
      set({ connected: true, status: "active", busy: true });
      run();
    },

    sync: () => {
      const s = get();
      if (!s.connected || s.busy) return;
      if (s.live) return void liveSync(false);
      set({ busy: true });
      run();
    },

    autoSync: () => {
      if (isLive()) {
        set({ live: true });
        void liveLoad(true);
        return;
      }
      const s = get();
      if (!s.loaded) set({ loaded: true });
      if (s.connected && !s.busy && Date.now() - s.lastSyncAt > GMAIL_AUTO_MS) get().sync();
    },

    refresh: () => {
      if (isLive()) {
        set({ live: true });
        void liveLoad(false);
      } else if (!get().loaded) set({ loaded: true });
    },

    disconnect: () => {
      if (get().live) {
        void (async () => {
          const { status, data } = await api<{ removed: boolean }>("/api/gmail/disconnect", "POST");
          if (status !== 200 || !data) return explain(status);
          set({ ...INITIAL, loaded: true, live: true });
          notify(GMAIL_MESSAGES.disconnected);
        })();
        return;
      }
      clearTimeout(timer);
      set({ ...INITIAL, loaded: true });
      notify(GMAIL_MESSAGES.disconnected);
    },

    skip: (id) => {
      const { restore } = take(id);
      if (!get().live) return;
      void api(`/api/gmail/items/${encodeURIComponent(id)}/skip`, "POST").then(({ status }) => {
        if (status === 404) return; // already gone on the server: nothing to restore
        if (status !== 200) {
          restore();
          explain(status);
        }
      });
    },

    save: (id) => {
      const email = get().inbox.find((m) => m.id === id);
      if (!email) return;
      const { restore } = take(id);
      const keep = () => {
        useNotes.getState().saveEmailNote(email);
        notify(GMAIL_MESSAGES.saved);
      };
      if (!get().live) return keep();
      void api(`/api/gmail/items/${encodeURIComponent(id)}/save`, "POST").then(({ status }) => {
        if (status === 200) keep();
        else if (status !== 404) {
          restore();
          explain(status);
        }
      });
    },
  };
});
