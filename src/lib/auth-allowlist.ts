/** Splits the ALLOWED_EMAILS value (comma separated) into lower-cased, trimmed addresses. */
export const parseAllowlist = (raw: string | undefined): string[] =>
  (raw ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/** True only when the address is on the list; an empty or missing list lets nobody in. */
export const isAllowedEmail = (email: string | null | undefined, raw: string | undefined): boolean => {
  const address = email?.trim().toLowerCase();
  return Boolean(address) && parseAllowlist(raw).includes(address as string);
};
