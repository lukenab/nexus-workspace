import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "@/config/security-headers";

const directive = (csp: string, name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `))?.slice(name.length + 1).split(" ") ?? [];

describe("security headers", () => {
  const prod = contentSecurityPolicy({ dev: false });

  it("closes what the app never uses", () => {
    expect(directive(prod, "object-src")).toEqual(["'none'"]);
    expect(directive(prod, "frame-ancestors")).toEqual(["'none'"]);
    expect(directive(prod, "base-uri")).toEqual(["'self'"]);
    expect(directive(prod, "default-src")).toEqual(["'self'"]);
    expect(prod).toContain("upgrade-insecure-requests");
  });

  it("lets forms go only to this site and Google, and scripts only from this site, Spotify's player and inline", () => {
    expect(directive(prod, "form-action")).toEqual(["'self'", "https://accounts.google.com"]);
    expect(directive(prod, "script-src")).toEqual(["'self'", "'unsafe-inline'", "https://sdk.scdn.co"]);
    expect(prod).not.toContain("unsafe-eval");
  });

  it("allows what the features need: Spotify, the R2 bucket for uploads, Google profile photos", () => {
    expect(directive(prod, "connect-src")).toEqual(expect.arrayContaining(["https://api.spotify.com", "https://*.r2.cloudflarestorage.com"]));
    // the pictures of questions are shown straight from the private bucket (signed addresses)
    expect(directive(prod, "img-src")).toContain("https://*.r2.cloudflarestorage.com");
    expect(directive(prod, "img-src")).toContain("https://*.googleusercontent.com");
  });

  it("is looser only on a development server (hot reload needs eval and a websocket)", () => {
    const dev = contentSecurityPolicy({ dev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
    expect(directive(dev, "connect-src")).toContain("ws:");
    expect(dev).not.toContain("upgrade-insecure-requests");
  });

  it("sends the other headers, and HSTS only in production", () => {
    const names = (dev: boolean) => securityHeaders({ dev }).map((h) => h.key);
    expect(names(false)).toEqual(expect.arrayContaining(["Content-Security-Policy", "X-Content-Type-Options", "X-Frame-Options", "Referrer-Policy", "Permissions-Policy", "Strict-Transport-Security"]));
    expect(names(true)).not.toContain("Strict-Transport-Security");
    expect(securityHeaders({ dev: false }).find((h) => h.key === "X-Content-Type-Options")?.value).toBe("nosniff");
  });
});
