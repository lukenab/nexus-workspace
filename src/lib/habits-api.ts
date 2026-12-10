import { apiFetch } from "@/lib/api/client";
import type { StreakState } from "@/lib/streak";
import type { LifecycleAction } from "@/lib/tasks-api";

/** A habit as /api/habits sends it: its whole history in `log`, and when it was put away or deleted (absent = not). */
export type ServerHabit = {
  id: string;
  name: string;
  color: string;
  days: number[];
  target: number;
  unit: string;
  /** How much one tap adds, in `unit`; `target` counts the steps. */
  step: number;
  log: Record<string, number>;
  archivedAt?: string;
  deletedAt?: string;
};
/** The parts of a habit that are saved with `PATCH`. The history goes one day at a time. */
export type HabitFields = { name: string; color: string; days: number[]; target: number; unit: string; step: number };

/** Every habit of the person, archived and deleted ones too. */
export const fetchAllHabits = async () => (await apiFetch<{ habits: ServerHabit[] }>("/api/habits?scope=all")).habits;

export const createHabitRemote = (id: string, f: HabitFields, log: Record<string, number>) => apiFetch<{ habit: ServerHabit }>("/api/habits", { method: "POST", body: { id, ...f, log } });
export const patchHabitRemote = (id: string, patch: Partial<HabitFields>) => apiFetch<{ habit: ServerHabit }>(`/api/habits/${id}`, { method: "PATCH", body: patch });
export const deleteHabitRemote = (id: string) => apiFetch<{ ok: true }>(`/api/habits/${id}`, { method: "DELETE" });
export const lifecycleHabitRemote = (id: string, action: LifecycleAction) => apiFetch<{ ok: true }>(`/api/archive/habit/${id}/${action}`, { method: "POST" });
/** `value` 0 clears the day. */
export const setLogRemote = (id: string, day: string, value: number) => apiFetch<{ ok: true }>(`/api/habits/${id}/logs/${day}`, { method: "PUT", body: { value } });
export const importHabitsRemote = (habits: (HabitFields & { localId: string; log: Record<string, number>; archivedAt: string | null; deletedAt: string | null })[]) =>
  apiFetch<{ habits: { localId: string; id: string }[] }>("/api/habits/import", { method: "POST", body: { habits } });

export const fetchStreak = () => apiFetch<{ state: StreakState; updatedAt: string | null }>("/api/streak");
export const saveStreakRemote = (state: StreakState) => apiFetch<{ updatedAt: string }>("/api/streak", { method: "PUT", body: state });
