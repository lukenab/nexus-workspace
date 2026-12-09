import { withTransition } from "@/lib/scene-transition";
import { saveSettingsRemote } from "@/lib/settings-api";
import { ACCOUNT_KEYS, accountOf, isNoSettings, sameAccount, type AccountSettings } from "@/lib/settings-sync";
import { createSyncCore, type Step } from "@/lib/sync-core";
import { accountFromServer, useSettings } from "@/stores/settings-store";

/**
 * Keeps the settings of the account (the theme, the scene, the reminders…: lib/settings-sync.ts) in step with the server, through the shared engine (lib/sync-core.ts), the same way as the
 * statuses and priorities (lib/plan-options-sync-run.ts): one small document, saved as a whole when it changes, the last save wins. The settings of the device stay where they are.
 * A person who signs in on another device finds their settings there; a person who signs in on a browser where somebody else was never inherits the other's.
 */

/** What the server was last known to hold (null: nothing, so the browser's settings are sent). */
let known: AccountSettings | null = null;
let adopted = false;
let applying: Promise<void> | null = null;

const current = (): AccountSettings => accountOf(useSettings.getState());

function plan(): Step[] {
  const now = current();
  if (sameAccount(known, now)) return [];
  let before: AccountSettings | null = null;
  return [
    {
      apply: () => {
        before = known;
        known = now;
      },
      run: async () => void (await saveSettingsRemote(now)),
      rollback: () => void (known = before),
    },
  ];
}

const core = createSyncCore({
  isRemote: () => useSettings.getState().remote,
  subscribe: (onChange) => void useSettings.subscribe((state, prev) => ACCOUNT_KEYS.some((k) => state[k] !== prev[k]) && onChange()),
  plan,
  onSettled: () => saveBase(),
  messages: { offline: "Chưa lưu được cài đặt lên máy chủ. Nexus sẽ thử lại.", conflict: "Cài đặt đã được sửa ở nơi khác." },
});

export const setSettingsResyncHandler = core.setResync;
export const pendingSettingsRequests = core.pending;
export const hasUnsyncedSettings = core.unsynced;
export const flushSettings = core.flush;
export const startSettingsSync = core.start;

/** For tests: forgets everything the engine knows and stops its timers. */
export function resetSettingsSync() {
  core.reset();
  known = null;
  adopted = false;
  applying = null;
}

const BASE_KEY = "nexus-settings-base";

/** What the server held when this browser last agreed with it, kept in the browser, so after a reload it can tell whether the person changed a setting here that was not sent yet. */
function saveBase() {
  const store = useSettings.getState();
  if (!store.syncedFor || !store.remote || !known) return;
  try {
    window.localStorage.setItem(BASE_KEY, JSON.stringify({ userId: store.syncedFor, doc: known }));
  } catch {
    /* storage full or blocked: the next load simply trusts the server more */
  }
}

function loadBase(userId: string): AccountSettings | null {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BASE_KEY) ?? "null") as { userId?: string; doc?: AccountSettings } | null;
    return raw && raw.userId === userId && raw.doc ? raw.doc : null;
  } catch {
    return null;
  }
}

/**
 * Makes the browser agree with the server. The first time as a person: the settings this browser holds are sent when the server has none yet and they are not somebody else's (a person
 * who used the app before settings were kept for the account loses nothing); when they are somebody else's the person starts from the defaults, and when the server has some it wins.
 * After that the server's are taken, unless the person changed one here and it was not sent yet.
 */
export function applyServerSettings(data: { userId: string; settings: Partial<AccountSettings> }): Promise<void> {
  if (applying) return applying;
  const run = (async () => {
    if (core.pending() > 0) return;
    const store = useSettings.getState();
    const local = accountOf(store);
    const server = data.settings;
    const take = () => {
      const apply = () => useSettings.getState().replaceFromServer(server, data.userId);
      // a change of the theme or of the scene is a dissolve, not a jump (lib/scene-transition.ts)
      const looks = (server.themeMode !== undefined && server.themeMode !== local.themeMode) || (server.scene !== undefined && server.scene !== local.scene);
      if (looks && typeof document !== "undefined") withTransition(apply);
      else apply();
      // what the browser will hold once it is applied (that may be a moment later, inside a transition)
      known = accountFromServer(server);
    };
    const keepLocal = (base: AccountSettings | null) => {
      known = base;
      useSettings.setState({ syncedFor: data.userId, remote: true });
    };

    if (store.syncedFor !== data.userId) {
      const foreign = store.syncedFor !== null;
      if (!foreign && isNoSettings(server)) keepLocal(null);
      else take();
    } else {
      const base = adopted ? known : loadBase(data.userId);
      if (base && !sameAccount(local, base)) keepLocal(base);
      else take();
    }
    adopted = true;
    saveBase();
    if (core.unsynced()) core.schedule(0);
  })();
  applying = run;
  void run.then(
    () => void (applying = null),
    () => void (applying = null),
  );
  return run;
}
