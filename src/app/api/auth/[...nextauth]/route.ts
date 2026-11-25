import type { NextRequest } from "next/server";
import { handlers } from "@/auth";

/**
 * Local dev only. Next rewrites loopback addresses in a NextRequest URL to "localhost", but the dev server is
 * opened on 127.0.0.1 (Spotify requires it). Auth.js builds the Google callback URL from the request URL, so
 * the callback would go to a host the sign-in cookies do not belong to. Rebuilding the request as a plain
 * Request from the Host header keeps the browser's own address. Production requests are left alone.
 */
function withRealHost(req: NextRequest): NextRequest {
  if (process.env.NODE_ENV === "production") return req;
  const host = req.headers.get("host");
  if (!host || host === req.nextUrl.host) return req;
  const url = new URL(req.nextUrl.href);
  url.host = host;
  const init = { method: req.method, headers: req.headers, body: req.body, duplex: "half" } as RequestInit;
  return new Request(url, init) as unknown as NextRequest;
}

export const GET = (req: NextRequest) => handlers.GET(withRealHost(req));
export const POST = (req: NextRequest) => handlers.POST(withRealHost(req));
