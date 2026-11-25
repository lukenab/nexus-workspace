"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { LoginCard } from "@/components/login/login-card";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { useParallax } from "@/hooks/use-parallax";
import { greetingPart } from "@/lib/greeting";
import { parseLastUser, readLastUserRaw } from "@/lib/last-user";
import { LOGIN_ERROR_GENERIC, loginErrorMessage } from "@/lib/login-error";
import { ARRIVE_FLAG } from "@/lib/motion";

/** The city lights come on this long after the scene appears (0 with reduced motion). */
const LIGHTS_ON_MS = 380;
/** The card has landed by now, so an error shakes it (not before it is visible). */
const SHAKE_AFTER_MS = 1900;

const noSubscribe = () => () => {};
const partNow = () => greetingPart(new Date().getHours());
const noPart = () => "";
const noUser = () => null;

const setArriveFlag = (on: boolean) => {
  try {
    if (on) window.sessionStorage.setItem(ARRIVE_FLAG, "1");
    else window.sessionStorage.removeItem(ARRIVE_FLAG);
  } catch {
    /* storage blocked: the app simply skips the arrival effect */
  }
};

type Props = {
  /** City scene (a server component), passed in so it stays on the server. */
  scene: ReactNode;
  /** Auth.js error code from ?error=, if any. */
  error?: string;
};

/**
 * Full-screen sign-in: city scene, glass card, one Google button.
 * Clicking sets the "arrival" flag (the app shell plays the zoom after Google sends the visitor back).
 */
export function LoginScreen({ scene, error: errorCode }: Props) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const cardWrapRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  // First screen of the visit: city lights off, switched on shortly (only matters at night).
  const [unlit, setUnlit] = useState(true);
  const [loading, setLoading] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [shake, setShake] = useState(false);
  const [error, setError] = useState(() => loginErrorMessage(errorCode));

  const part = useSyncExternalStore(noSubscribe, partNow, noPart);
  const lastRaw = useSyncExternalStore(noSubscribe, readLastUserRaw, noUser);
  const user = useMemo(() => parseLastUser(lastRaw), [lastRaw]);

  useParallax({ root: rootRef, scene: sceneRef, card: cardWrapRef, glow: cardRef });

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timers = [window.setTimeout(() => setUnlit(false), reduced ? 0 : LIGHTS_ON_MS)];
    // Nothing is in flight on a fresh /login, so a leftover arrival flag (a cancelled attempt) is dropped.
    setArriveFlag(false);
    if (errorCode) {
      timers.push(window.setTimeout(() => setShake(true), reduced ? 0 : SHAKE_AFTER_MS));
      router.replace("/login"); // the message stays (state); the URL loses ?error
    }
    // Back from Google (bfcache) shows the page as it was left: reset it.
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      setLoading(false);
      setLeaving(false);
    };
    const onUnload = () => setLeaving(true);
    window.addEventListener("pageshow", onShow);
    window.addEventListener("beforeunload", onUnload);
    return () => {
      timers.forEach(window.clearTimeout);
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("beforeunload", onUnload);
    };
    // Runs once: errorCode is the value the page was opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fail = () => {
    setArriveFlag(false);
    setLoading(false);
    setLeaving(false);
    setError(LOGIN_ERROR_GENERIC);
    setShake(true);
  };

  const start = async (otherAccount: boolean) => {
    if (loading) return;
    setArriveFlag(true);
    setError(null);
    setLoading(true);
    try {
      await signIn("google", { redirectTo: "/" }, otherAccount ? { prompt: "select_account" } : undefined);
    } catch {
      fail();
    }
  };

  return (
    <div ref={rootRef} className={`lg-root${unlit ? " lg-unlit" : ""}`}>
      <div className="lg-sc" aria-hidden="true">
        <div className="lg-zw">
          <div ref={sceneRef} className="lg-par">
            {scene}
          </div>
        </div>
      </div>

      <div className="lg-tg">
        <ThemeToggle />
      </div>

      <main className="lg-wrap" aria-labelledby="lg-title">
        <div className="lg-cardin">
          <div ref={cardWrapRef}>
            <LoginCard
              part={part}
              user={user}
              loading={loading}
              leaving={leaving}
              shake={shake}
              error={error}
              cardRef={cardRef}
              onShakeEnd={() => setShake(false)}
              onSignIn={() => void start(false)}
              onOtherAccount={() => void start(true)}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
