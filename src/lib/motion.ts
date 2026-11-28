import { ARRIVE_KEY } from "@/lib/storage";

/**
 * Durations and easing shared by the two halves of the sign-in transition, so they are tuned in one place:
 * the /login card fading out on click, and the "arrival" in the app shell (the camera pulling out of the
 * city while the sidebar and the page slide in). CSS reads them as the variables from `motionCssVars()`,
 * set on <html> by the root layout; TypeScript reads the numbers.
 */
export const LEAVE = {
  /** The card fades while the browser heads to Google. */
  cardFadeMs: 200,
} as const;

export const ARRIVE = {
  /** Scene pulls out from `scale` to 1 while the veil fades (no blur: a filter on the whole scene is what made it stutter). */
  zoomMs: 900,
  easing: "cubic-bezier(.65,.02,.25,1)",
  scale: 1.6,
  originY: "60%",
  /** Sidebar slides in from the left. */
  sidebarMs: 700,
  sidebarDelayMs: 100,
  /** Top bar, then the first and the remaining blocks of the page, slide up in turn. */
  itemMs: 600,
  itemDelaysMs: [300, 410, 520],
  /** Everything has settled; the attribute is removed. */
  totalMs: 1200,
  /** Reduced motion: only a short crossfade of the veil. */
  reducedMs: 300,
  /** A weak device (see WEAK_DEVICE): no zoom, the veil fades. */
  liteMs: 500,
} as const;

/** sessionStorage flag set on /login before leaving for Google; the app shell plays the arrival once. */
export const ARRIVE_FLAG = ARRIVE_KEY;

export function motionCssVars(): Record<string, string> {
  const ms = (n: number) => `${n}ms`;
  return {
    "--leave-card": ms(LEAVE.cardFadeMs),
    "--arrive-zoom": ms(ARRIVE.zoomMs),
    "--arrive-ease": ARRIVE.easing,
    "--arrive-scale": String(ARRIVE.scale),
    "--arrive-origin-y": ARRIVE.originY,
    "--arrive-side": ms(ARRIVE.sidebarMs),
    "--arrive-side-delay": ms(ARRIVE.sidebarDelayMs),
    "--arrive-item": ms(ARRIVE.itemMs),
    "--arrive-d1": ms(ARRIVE.itemDelaysMs[0]),
    "--arrive-d2": ms(ARRIVE.itemDelaysMs[1]),
    "--arrive-d3": ms(ARRIVE.itemDelaysMs[2]),
    "--arrive-reduced": ms(ARRIVE.reducedMs),
    "--arrive-lite": ms(ARRIVE.liteMs),
  };
}

/**
 * A device that should not be asked to zoom the whole scene: 4 cores or fewer, 4 GB of memory or less, or the browser asked to save
 * data. The same test is in the boot script (it has to run before the first paint), written out there because that is a string.
 */
export const WEAK_DEVICE = { maxCores: 4, maxMemoryGb: 4 } as const;

export function isWeakDevice(nav: { hardwareConcurrency?: number; deviceMemory?: number; connection?: { saveData?: boolean } } = navigator): boolean {
  return (
    (!!nav.hardwareConcurrency && nav.hardwareConcurrency <= WEAK_DEVICE.maxCores) ||
    (!!nav.deviceMemory && nav.deviceMemory <= WEAK_DEVICE.maxMemoryGb) ||
    nav.connection?.saveData === true
  );
}
