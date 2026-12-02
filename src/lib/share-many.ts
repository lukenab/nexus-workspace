import { ApiClientError } from "@/lib/api/client";

/** What came of sending one thing to several people, one after the other. */
export type SendManyResult<P> = {
  sent: P[];
  /** Everybody it did not reach: the ones whose send failed, and (after `problem`) the ones that were not tried. */
  failed: P[];
  /** Set when the thing itself was refused (404: not saved to the server yet, 422: empty or too big), which would be refused again for everybody, so the rest were not tried. */
  problem: ApiClientError | null;
};

/**
 * Sends to each person in turn (the route takes one recipient; one after the other keeps the load low and the order the one they were picked in).
 * A failure for one person (the network, a busy server) does not stop the others; a refusal of the thing itself (404 or 422) does.
 */
export async function sendToMany<P>(people: P[], send: (person: P) => Promise<unknown>): Promise<SendManyResult<P>> {
  const sent: P[] = [];
  const failed: P[] = [];
  for (let i = 0; i < people.length; i++) {
    try {
      await send(people[i]);
      sent.push(people[i]);
    } catch (e) {
      if (e instanceof ApiClientError && (e.status === 404 || e.status === 422)) return { sent, failed: [...failed, ...people.slice(i)], problem: e };
      failed.push(people[i]);
    }
  }
  return { sent, failed, problem: null };
}
