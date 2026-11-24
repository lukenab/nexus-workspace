import { Suspense } from "react";
import { NotesBoard } from "@/components/notes/notes-board";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("note");

export default function NotePage() {
  return (
    // NotesBoard reads ?note= (useSearchParams), which needs a Suspense boundary.
    <Suspense>
      <NotesBoard />
    </Suspense>
  );
}
