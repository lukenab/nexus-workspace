/** The time zone people get until they pick another (Vietnam). */
export const DEFAULT_TZ = "Asia/Ho_Chi_Minh";

/** Is `tz` an IANA time zone this runtime knows ("Asia/Ho_Chi_Minh", "UTC", "America/New_York")? */
export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * "Today" as 'YYYY-MM-DD' in a time zone. `boundaryHour` moves the start of the day: with 4 the day starts at 04:00, so 02:30
 * still belongs to the day before (the rule of the daily streak). This is the one function that means "hôm nay"; the server
 * and, as the modules move to it, the client use it with the person's `user_settings.tz`.
 */
export function dayKeyInZone(now: Date, tz: string = DEFAULT_TZ, boundaryHour = 0): string {
  const zone = isValidTimeZone(tz) ? tz : DEFAULT_TZ;
  const shifted = new Date(now.getTime() - boundaryHour * 3_600_000);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(shifted);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}
