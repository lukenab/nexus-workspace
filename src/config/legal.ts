/** When the privacy policy and the terms were last changed (change it whenever their text changes). */
export const LEGAL_UPDATED = "27/11/2026";

/**
 * Where people can write to about their data. Set CONTACT_EMAIL (on Vercel and in .env.local) to the address you want shown on
 * the public pages; it is read when the site is built. Without it the pages say so instead of showing an address.
 */
export const contactEmail = (env: Record<string, string | undefined> = process.env): string | null => env.CONTACT_EMAIL?.trim() || null;
