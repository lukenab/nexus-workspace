import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { OPTION_COPY } from "@/config/plan-options";
import { checkOptionName, nextOptionColor, prioOptions, statusOptions, type OptionNameCheck } from "@/lib/plan-options";
import { STORAGE_KEYS } from "@/lib/storage";
import type { OptionColor, PlanOptionsDoc, PrioOption, StatusGroup, StatusOption } from "@/types/plan-options";

export type OptionResult<T> = { ok: true; option: T } | { ok: false; error: string };

type State = {
  /** Persisted: what the person added to the built-in statuses and priorities. */
  status: StatusOption[];
  prio: PrioOption[];
  /** Persisted: who the options above were last synced with (users.id), so another person on this browser never inherits them. */
  syncedFor: string | null;
  /** Session only: the server has been reached and agrees with these options; changes are sent to it (lib/plan-options-sync-run.ts). */
  remote: boolean;
};

type Actions = {
  /** The server's options become this browser's, and from now on changes are sent to the server too. */
  replaceFromServer: (doc: PlanOptionsDoc, userId: string) => void;
  addStatus: (name: string, group?: StatusGroup) => OptionResult<StatusOption>;
  addPrio: (name: string) => OptionResult<PrioOption>;
  /** Renames, recolors or (statuses) changes what the status counts as. The tasks that use it are the caller's business (stores/plan-option-actions.ts). */
  updateStatus: (id: string, patch: Partial<Pick<StatusOption, "name" | "color" | "group">>) => OptionResult<StatusOption>;
  updatePrio: (id: string, patch: Partial<Pick<PrioOption, "name" | "color">>) => OptionResult<PrioOption>;
  removeStatus: (id: string) => StatusOption | null;
  removePrio: (id: string) => PrioOption | null;
};

const message = (check: Exclude<OptionNameCheck, { ok: true }>) => OPTION_COPY[check.error];

export const usePlanOptions = create<State & Actions>()(
  persist(
    (set, get) => ({
      status: [],
      prio: [],
      syncedFor: null,
      remote: false,

      replaceFromServer: (doc, userId) => set({ status: doc.status, prio: doc.prio, syncedFor: userId, remote: true }),

      addStatus: (raw, group = "todo") => {
        const { status } = get();
        const all = statusOptions(status);
        const check = checkOptionName(raw, all, undefined, all.length);
        if (!check.ok) return { ok: false, error: message(check) };
        const option: StatusOption = { id: crypto.randomUUID(), name: check.name, color: nextOptionColor(status.length), group };
        set({ status: [...status, option] });
        return { ok: true, option };
      },
      addPrio: (raw) => {
        const { prio } = get();
        const all = prioOptions(prio);
        const check = checkOptionName(raw, all, undefined, all.length);
        if (!check.ok) return { ok: false, error: message(check) };
        const option: PrioOption = { id: crypto.randomUUID(), name: check.name, color: nextOptionColor(prio.length) };
        set({ prio: [...prio, option] });
        return { ok: true, option };
      },

      updateStatus: (id, patch) => {
        const { status } = get();
        const before = status.find((o) => o.id === id);
        if (!before) return { ok: false, error: OPTION_COPY.none };
        let name = before.name;
        if (patch.name !== undefined) {
          const check = checkOptionName(patch.name, statusOptions(status), id);
          if (!check.ok) return { ok: false, error: message(check) };
          name = check.name;
        }
        const option: StatusOption = { ...before, name, ...(patch.color ? { color: patch.color as OptionColor } : {}), ...(patch.group ? { group: patch.group } : {}) };
        set({ status: status.map((o) => (o.id === id ? option : o)) });
        return { ok: true, option };
      },
      updatePrio: (id, patch) => {
        const { prio } = get();
        const before = prio.find((o) => o.id === id);
        if (!before) return { ok: false, error: OPTION_COPY.none };
        let name = before.name;
        if (patch.name !== undefined) {
          const check = checkOptionName(patch.name, prioOptions(prio), id);
          if (!check.ok) return { ok: false, error: message(check) };
          name = check.name;
        }
        const option: PrioOption = { ...before, name, ...(patch.color ? { color: patch.color as OptionColor } : {}) };
        set({ prio: prio.map((o) => (o.id === id ? option : o)) });
        return { ok: true, option };
      },

      removeStatus: (id) => {
        const gone = get().status.find((o) => o.id === id) ?? null;
        if (gone) set((s) => ({ status: s.status.filter((o) => o.id !== id) }));
        return gone;
      },
      removePrio: (id) => {
        const gone = get().prio.find((o) => o.id === id) ?? null;
        if (gone) set((s) => ({ prio: s.prio.filter((o) => o.id !== id) }));
        return gone;
      },
    }),
    {
      name: STORAGE_KEYS.planOptions,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Rehydrated by <AppStateSync /> after React hydration to avoid SSR mismatches.
      skipHydration: true,
      partialize: (s) => ({ status: s.status, prio: s.prio, syncedFor: s.syncedFor }),
    },
  ),
);
