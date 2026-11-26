import { fetchSubjects, importSubjectsRemote, type FetchedSubjects } from "@/lib/subjects-api";
import { planSubjectSync, remapSubjectIds } from "@/lib/subjects-sync";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";

let running: Promise<void> | null = null;

/**
 * Makes the browser agree with what the server has. The first time as a person: the subjects this browser made before (they
 * only existed here) are sent to the server, and the tasks, decks and documents that point to them are re-pointed at the ids
 * the server gave; after that the server's list simply replaces the local one. While a change of the person's is on its way to
 * the server nothing is replaced (the next refresh settles it).
 */
export function applyServerSubjects(data: FetchedSubjects): Promise<void> {
  if (running) return running;
  const run = (async () => {
    const store = useSubjects.getState();
    if (store.pending > 0) return;
    let server = data.subjects;
    if (store.syncedFor !== data.userId) {
      const plan = planSubjectSync({ local: store.subjects, server, syncedFor: store.syncedFor, userId: data.userId });
      const idMap = { ...plan.idMap };
      if (plan.toImport.length) {
        const sent = await importSubjectsRemote(plan.toImport.map((s) => ({ name: s.name, color: s.color, archived: s.archivedAt !== null })));
        sent.subjects.forEach((r, i) => {
          if (r.id) idMap[plan.toImport[i].id] = r.id;
        });
        server = (await fetchSubjects()).subjects;
      }
      if (Object.keys(idMap).length) {
        const moved = remapSubjectIds({ tasks: usePlan.getState().tasks, decks: useLearn.getState().decks, docs: useLearn.getState().docs, log: useLearn.getState().log }, idMap);
        if (moved.tasks) usePlan.setState({ tasks: moved.tasks });
        if (moved.decks || moved.docs || moved.log) {
          useLearn.setState({ ...(moved.decks ? { decks: moved.decks } : {}), ...(moved.docs ? { docs: moved.docs } : {}), ...(moved.log ? { log: moved.log } : {}) });
        }
      }
    }
    useSubjects.getState().replaceFromServer(server, data.userId);
  })();
  running = run;
  // Cleared after the run, never inside it: a run with nothing to wait for finishes before the line above has set it.
  void run.then(
    () => void (running = null),
    () => void (running = null),
  );
  return run;
}
