import type { StateStorage } from "zustand/middleware";

/**
 * Where the habits are saved. Today it is localStorage; the store only talks to this object, so moving the
 * data to an API later means replacing it with another StateStorage (its methods may be async) and nothing
 * in the UI changes. Reads and writes never throw: with storage blocked the app just keeps the data in memory.
 */
export const habitsRepo: StateStorage = {
  getItem: (name) => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* quota or blocked storage */
    }
  },
  removeItem: (name) => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* blocked storage */
    }
  },
};
