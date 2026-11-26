import { ApiError } from "@/lib/api/errors";

/**
 * Two tabs editing the same note or task: the client sends the `updatedAt` it last saw; when the row has changed since,
 * the answer is 409 so the client can reload instead of overwriting the other change. No `updatedAt` sent = no check.
 */
export function assertFresh(current: Date | string, sent: string | undefined): void {
  if (sent === undefined) return;
  const a = new Date(current).getTime();
  const b = new Date(sent).getTime();
  if (Number.isNaN(b) || a !== b) throw new ApiError("conflict");
}
