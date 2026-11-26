import type { ReactNode } from "react";

/** The public pages sit outside the app frame: no sidebar, no top bar, and (see proxy.ts) no sign-in needed. */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return children;
}
