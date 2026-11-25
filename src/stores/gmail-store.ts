import { create } from "zustand";
import { GMAIL_AUTO_MS, GMAIL_FIRST_TAKE, GMAIL_MESSAGES, GMAIL_MORE_TAKE, GMAIL_RUN_MS } from "@/config/gmail";
import { SAMPLE_EMAILS } from "@/data/sample-emails";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";
import type { GmailItem } from "@/types/gmail";

/**
 * Gmail in Hộp thư, on a preview: connecting and syncing are simulated with sample emails, and nothing is saved
 * (a reload is "not connected" again). Saved emails become real notes in the notes store. The real connection
 * (OAuth, sync, the 15-minute rule) is the server side of PROMPT_MULTIUSER.md, Part B, and will replace `run()`.
 */
type GmailState = {
  connected: boolean;
  /** A sync is running. */
  busy: boolean;
  /** When the last sync finished (ms), 0 = never. */
  lastSyncAt: number;
  /** How many sample emails have "arrived" so far. */
  seen: number;
  /** Emails waiting to be looked at. */
  inbox: GmailItem[];
};

type GmailActions = {
  connect: () => void;
  /** "Đồng bộ ngay" (ignored while a sync is running). */
  sync: () => void;
  /** Runs when Hộp thư opens: syncs only if the last one is old enough. */
  autoSync: () => void;
  /** Keeps the notes that were saved; drops the connection and the emails still waiting. */
  disconnect: () => void;
  skip: (id: string) => void;
  /** Turns an email into a note in Hộp thư and removes it from the waiting list. */
  save: (id: string) => void;
};

const INITIAL: GmailState = { connected: false, busy: false, lastSyncAt: 0, seen: 0, inbox: [] };

let timer: ReturnType<typeof setTimeout> | undefined;

export const useGmail = create<GmailState & GmailActions>()((set, get) => {
  const notify = (message: string) => useUi.getState().notify(message);

  /** One simulated sync: the first brings 10 emails, the next ones 2 each, until the samples run out. */
  const run = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const s = get();
      if (!s.connected) return;
      const take = s.seen === 0 ? GMAIL_FIRST_TAKE : GMAIL_MORE_TAKE;
      const fresh = SAMPLE_EMAILS.slice(s.seen, s.seen + take);
      set({ busy: false, seen: s.seen + fresh.length, lastSyncAt: Date.now(), inbox: [...s.inbox, ...fresh] });
      notify(!fresh.length ? GMAIL_MESSAGES.none : s.seen === 0 ? GMAIL_MESSAGES.first : GMAIL_MESSAGES.more(fresh.length));
    }, GMAIL_RUN_MS);
  };

  return {
    ...INITIAL,

    connect: () => {
      if (get().connected) return;
      set({ connected: true, busy: true });
      run();
    },
    sync: () => {
      const s = get();
      if (!s.connected || s.busy) return;
      set({ busy: true });
      run();
    },
    autoSync: () => {
      const s = get();
      if (s.connected && !s.busy && Date.now() - s.lastSyncAt > GMAIL_AUTO_MS) get().sync();
    },
    disconnect: () => {
      clearTimeout(timer);
      set({ ...INITIAL });
      notify(GMAIL_MESSAGES.disconnected);
    },
    skip: (id) => set((s) => ({ inbox: s.inbox.filter((m) => m.id !== id) })),
    save: (id) => {
      const email = get().inbox.find((m) => m.id === id);
      if (!email) return;
      useNotes.getState().saveEmailNote(email);
      set((s) => ({ inbox: s.inbox.filter((m) => m.id !== id) }));
      notify(GMAIL_MESSAGES.saved);
    },
  };
});
