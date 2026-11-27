import { usePlanOptions, type OptionResult } from "@/stores/plan-options-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";
import type { PrioOption, StatusOption } from "@/types/plan-options";

/**
 * What changing an option does to the tasks that use it. The store of the options only knows the options; a task keeps its own
 * `status` (what it counts as) and the id of the status it uses, so these keep the two in step.
 */

const using = (key: "statusKey" | "prioKey", id: string) => usePlan.getState().tasks.filter((t) => t[key] === id);

/** Renames, recolors or moves a status to another group. A task that uses it counts as the new group from now on (ticking it, the streak and "Chưa xong" follow). */
export function changeStatusOption(id: string, patch: Partial<Pick<StatusOption, "name" | "color" | "group">>): OptionResult<StatusOption> {
  const before = usePlanOptions.getState().status.find((o) => o.id === id);
  const result = usePlanOptions.getState().updateStatus(id, patch);
  if (result.ok && before && result.option.group !== before.group) {
    for (const task of using("statusKey", id)) usePlan.getState().setStatus(task.id, result.option.group, id);
  }
  return result;
}

export function changePrioOption(id: string, patch: Partial<Pick<PrioOption, "name" | "color">>): OptionResult<PrioOption> {
  return usePlanOptions.getState().updatePrio(id, patch);
}

/** Removes a status: the tasks that used it keep what they count as and show the built-in status of that group. Returns how many tasks went back. */
export function deleteStatusOption(id: string): number {
  const affected = using("statusKey", id).length;
  const gone = usePlanOptions.getState().removeStatus(id);
  if (!gone) return 0;
  usePlan.setState((s) => ({ tasks: s.tasks.map((t) => (t.statusKey === id ? { ...t, statusKey: null } : t)) }));
  useUi.getState().notify(`Đã xóa trạng thái “${gone.name}”${affected ? ` · ${affected} việc quay về trạng thái có sẵn` : ""}`);
  return affected;
}

/** Removes a priority: the tasks that used it show the built-in "Trung bình". Returns how many tasks went back. */
export function deletePrioOption(id: string): number {
  const affected = using("prioKey", id).length;
  const gone = usePlanOptions.getState().removePrio(id);
  if (!gone) return 0;
  usePlan.setState((s) => ({ tasks: s.tasks.map((t) => (t.prioKey === id ? { ...t, prioKey: null, prio: "mid" } : t)) }));
  useUi.getState().notify(`Đã xóa mức ưu tiên “${gone.name}”${affected ? ` · ${affected} việc quay về “Trung bình”` : ""}`);
  return affected;
}
