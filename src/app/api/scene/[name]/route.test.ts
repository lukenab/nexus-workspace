import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ value: null as null | { user: { id: string; email: string } } }));
vi.mock("@/auth", () => ({ auth: async () => session.value }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));

import { GET } from "@/app/api/scene/[name]/route";
import { MemoryLimiter } from "@/lib/api/rate-limit";

const ME = "5f0f4f1e-8c43-4f3b-9d0a-3a8c1d3b2f11";
const call = (name: string) => GET(new Request(`https://nexus.test/api/scene/${name}`, { headers: { host: "nexus.test" } }), { params: Promise.resolve({ name }) });

beforeEach(() => {
  (globalThis as unknown as { __nexusLimiter?: unknown }).__nexusLimiter = new MemoryLimiter();
  session.value = { user: { id: ME, email: "me@example.com" } };
});

describe("GET /api/scene/:name", () => {
  it("answers each scene with its svg, as an image", async () => {
    for (const [name, mark] of [["saigon", "nxSkyD"], ["saigon-tidy", "sgTsGlow"], ["hoguom", "hgSky"]] as const) {
      const res = await call(name);
      expect(res.status).toBe(200);
      expect(res.headers.get("content-type")).toContain("image/svg+xml");
      const text = await res.text();
      expect(text.startsWith("<svg")).toBe(true);
      expect(text).toContain(mark);
    }
  });
  it("the two scenes are different files, and one holds nothing of the other", async () => {
    const saigon = await (await call("saigon")).text();
    const hoguom = await (await call("hoguom")).text();
    expect(saigon).not.toContain("hgSky");
    expect(hoguom).not.toContain("nxSkyD");
    expect(hoguom.length).toBeGreaterThan(saigon.length);
  });
  it("the two Sài Gòn scenes are two files: the old one is the first drawing, refined (the yacht, the rowing boat and its rower of the nx-* classes), the new one has the sg-* classes and holds nothing of the old one", async () => {
    const old = await (await call("saigon")).text();
    const tidy = await (await call("saigon-tidy")).text();
    expect(Buffer.byteLength(old)).toBe(192980);
    for (const part of ["nx-rwr", "nx-arm", "nx-oar", "nx-hand", "nx-rpl"]) expect(old, part).toContain(part);
    expect(old).toContain('<g transform="translate(1060 772)">'); // the yacht stays where it is drawn: the quay is drawn over everything above y 692 (lib/scene-fit.ts)
    expect(old).toContain('data-ifc-ring="2"'); // the sky-garden ring on the tower with the red banner (the lower one, 85%)
    expect(old).not.toContain("#c77dff");
    expect(old).not.toContain("#9be07a");
    expect(old).toContain("nx-yc");
    expect(old).toContain("nx-sp");
    expect(old).not.toContain("sg-wake3");
    expect(old).not.toContain("sgTsGlow");
    expect(tidy).toContain("sg-wake3");
    expect(tidy).not.toContain("nx-yc");
    expect(tidy).not.toBe(old);
  });
  it("answers 404 for a name that is not a scene, never reading a path from it", async () => {
    for (const name of ["paris", "", "../../package.json", "hoguom.svg", "HOGUOM", "saigon-tidy.svg", "saigon-new"]) expect((await call(name)).status).toBe(404);
  });
  it("answers 401 without a session", async () => {
    session.value = null;
    expect((await call("hoguom")).status).toBe(401);
  });
});
