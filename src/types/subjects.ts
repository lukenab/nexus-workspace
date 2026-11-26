/** A subject (môn): the shared list that tasks, decks and documents point to by id. */
export type Subject = {
  id: string;
  name: string;
  /** One of SUBJECT_PALETTE. */
  color: string;
  /** ISO time it was put away, or null while it is in use. Archived subjects keep their data and color. */
  archivedAt: string | null;
  createdAt: string;
};
