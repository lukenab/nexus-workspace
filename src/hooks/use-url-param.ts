"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** Set when a param was pushed on this page, so closing can go back instead of stacking history. */
let pushedHere: { path: string; name: string } | null = null;

/**
 * A search param that drives open UI (task dialog `?task=`, open note `?note=`).
 * Opening pushes a history entry (Back closes it); closing goes back when we pushed it,
 * otherwise replaces the URL; `swap` changes the open item without a new history entry. Needs a <Suspense> boundary (useSearchParams).
 */
export function useUrlParam(name: string) {
  const router = useRouter();
  const pathname = usePathname();
  const value = useSearchParams().get(name);

  const open = useCallback(
    (v: string) => {
      pushedHere = { path: pathname, name };
      router.push(`${pathname}?${name}=${encodeURIComponent(v)}`, { scroll: false });
    },
    [router, pathname, name],
  );

  /** Show another item in the same UI: replaces the param without adding history, so closing still goes back to before it opened. */
  const swap = useCallback(
    (v: string) => router.replace(`${pathname}?${name}=${encodeURIComponent(v)}`, { scroll: false }),
    [router, pathname, name],
  );

  const close = useCallback(() => {
    if (pushedHere?.path === pathname && pushedHere.name === name) {
      pushedHere = null;
      router.back();
    } else {
      router.replace(pathname, { scroll: false });
    }
  }, [router, pathname, name]);

  return [value, open, close, swap] as const;
}

/** Cross-page link that opens an item on another page (e.g. note → task dialog). */
export const hrefWithParam = (path: string, name: string, v: string) => `${path}?${name}=${encodeURIComponent(v)}`;
