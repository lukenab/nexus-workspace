/**
 * The security headers every response carries (next.config.ts). Pure, so a test can read it.
 *
 * The content security policy lists the only places the app talks to or loads from: itself, Spotify (the player script, its
 * API and the cover art), Google (profile photos, the sign-in redirect) and the R2 bucket (documents and pictures of questions are PUT there straight
 * from the browser, and the pictures are shown from there). `'unsafe-inline'` stays for scripts and styles because Next.js writes small inline scripts for each page
 * and the page needs the colour theme before paint (lib/boot-script.ts); a per-request nonce would turn off static rendering.
 * Everything else is closed: no plugins, no framing by other sites, no other base address, forms go only to this site and Google.
 */
export type Header = { key: string; value: string };

export function contentSecurityPolicy({ dev }: { dev: boolean }): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", "https://sdk.scdn.co", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https://*.googleusercontent.com", "https://*.scdn.co", "https://*.spotifycdn.com", "https://*.r2.cloudflarestorage.com"],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", "https://api.spotify.com", "https://*.spotify.com", "wss://*.spotify.com", "https://*.r2.cloudflarestorage.com", ...(dev ? ["ws:", "http:"] : [])],
    "media-src": ["'self'", "blob:", "data:", "https://*.scdn.co", "https://*.spotifycdn.com"],
    "frame-src": ["https://sdk.scdn.co", "https://*.spotify.com"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    // A form that signs in is answered with a redirect to Google; the browser checks the redirect against this list too.
    "form-action": ["'self'", "https://accounts.google.com"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!dev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

export function securityHeaders({ dev }: { dev: boolean }): Header[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy({ dev }) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // The CSP's frame-ancestors does this in current browsers; the old header covers the rest.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Nothing here uses the camera, the microphone, the location or payments. (The Spotify player needs encrypted-media: not listed.)
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    // Not on a development server (plain http), and without includeSubDomains: other addresses of the domain are not ours to decide.
    ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
  ];
}
