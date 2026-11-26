/** For uptime checks and the Docker HEALTHCHECK: answers without a session, touches nothing, says nothing about the inside. */
export function GET() {
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
