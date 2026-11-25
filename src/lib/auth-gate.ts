export type GateDecision = "pass" | "to-login" | "to-home" | "unauthorized";

type GateInput = {
  pathname: string;
  signedIn: boolean;
  /** AUTH_SECRET, AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET are all set. */
  configured: boolean;
  production: boolean;
};

/** True when every Auth.js variable needed to sign in is present. */
export const authConfigured = (env: Record<string, string | undefined>): boolean =>
  Boolean(env.AUTH_SECRET && env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

/**
 * What the proxy does with a request. Without the Auth.js variables, dev stays open (so the app still
 * runs before the keys are filled in) while production stays closed: everything leads to /login.
 */
export function gateDecision({ pathname, signedIn, configured, production }: GateInput): GateDecision {
  if (!configured && !production) return "pass";
  if (pathname === "/login") return signedIn ? "to-home" : "pass";
  if (signedIn) return "pass";
  return pathname.startsWith("/api/") ? "unauthorized" : "to-login";
}
