/** Requests allowed per window, per person (or per address for public routes). Counted by lib/api/rate-limit.ts. */
export const RATE_LIMITS = {
  /** Reading and changing the person's own data. */
  crud: { max: 120, windowSec: 60 },
  /** Export and delete the whole account: heavy, and not something done often. */
  account: { max: 5, windowSec: 3600 },
  /** Feedback Nexus: a person writes to the owner a few times, not hundreds. */
  feedback: { max: 10, windowSec: 3600 },
  /** Gmail: it calls Google. */
  gmail: { max: 10, windowSec: 60 },
  /** Looking somebody up by e-mail address to send them something (POST /api/shares/lookup): each try tells whether an address has an account, so there are few. */
  shareLookup: { max: 20, windowSec: 3600 },
  /** Routes without a session, counted per IP address. */
  public: { max: 30, windowSec: 60 },
} as const;
export type RateBucket = keyof typeof RATE_LIMITS;

/** Pages of a list: how many by default and at most. */
export const PAGE_DEFAULT = 50;
export const PAGE_MAX = 100;
/** A JSON body larger than this (bytes) is refused. */
export const BODY_MAX_BYTES = 256 * 1024;
