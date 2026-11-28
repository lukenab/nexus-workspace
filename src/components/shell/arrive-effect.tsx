"use client";

import { useEffect } from "react";
import { getSession } from "next-auth/react";
import { readLastUserRaw, saveLastUser } from "@/lib/last-user";
import { ARRIVE, ARRIVE_FLAG, isWeakDevice } from "@/lib/motion";

/**
 * undefined until read. The flag is taken (read and cleared) once per page load; it lives here so that React
 * Strict Mode's second effect run in dev still sees it, and it is dropped once the effect has played.
 */
let pending: boolean | undefined;

function takeArrival(): boolean {
  if (pending === undefined) {
    try {
      pending = window.sessionStorage.getItem(ARRIVE_FLAG) === "1";
      window.sessionStorage.removeItem(ARRIVE_FLAG);
    } catch {
      pending = false;
    }
  }
  return pending;
}

/** Remembers who signed in (name, email, picture) so /login can say "welcome back". Only when Auth.js is set up. */
async function rememberUser() {
  if (document.documentElement.dataset.auth !== "on") return;
  try {
    const session = await getSession();
    if (session?.user) saveLastUser(session.user);
  } catch {
    /* offline or not signed in: nothing to remember */
  }
}

/**
 * Plays the arrival once after a sign-in (the veil lifts while the camera pulls out of the city, then the
 * sidebar and the page slide in; see styles/arrive.css). It runs only when /login set the flag just before
 * leaving for Google, never on reload or a new tab. On a weak device the zoom is left out and the veil only fades. Renders the veil
 * that covers the app until then.
 */
export function ArriveEffect() {
  useEffect(() => {
    const root = document.documentElement;
    const arriving = takeArrival();
    if (arriving || !readLastUserRaw()) void rememberUser();
    if (!arriving) {
      root.removeAttribute("data-arrive");
      root.removeAttribute("data-arrive-lite");
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // A weak device only fades (the boot script marked it before the first paint; this keeps it right after a client-side start).
    const lite = isWeakDevice();
    if (lite) root.dataset.arriveLite = "";
    root.dataset.arrive = "1";
    let timer = 0;
    // Two frames: the starting state must be painted once, or the transitions would have nothing to start from.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        root.dataset.arrive = "play";
        timer = window.setTimeout(() => {
          pending = false;
          root.removeAttribute("data-arrive");
          root.removeAttribute("data-arrive-lite");
        }, reduced ? ARRIVE.reducedMs + 100 : lite ? ARRIVE.liteMs + 100 : ARRIVE.totalMs);
      }),
    );
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      root.removeAttribute("data-arrive");
      root.removeAttribute("data-arrive-lite");
    };
  }, []);

  return <div aria-hidden="true" className="nx-arrive-veil" />;
}
