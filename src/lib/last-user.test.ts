import { describe, expect, it } from "vitest";
import { givenName, parseLastUser } from "@/lib/last-user";

describe("parseLastUser", () => {
  it("reads a stored user", () => {
    const raw = JSON.stringify({ name: "An", email: "a@x.com", image: "https://i/x.png" });
    expect(parseLastUser(raw)).toEqual({ name: "An", email: "a@x.com", image: "https://i/x.png" });
  });
  it("fills missing fields with empty strings", () => {
    expect(parseLastUser(JSON.stringify({ email: "a@x.com" }))).toEqual({ name: "", email: "a@x.com", image: "" });
  });
  it("treats bad or empty data as nobody", () => {
    expect(parseLastUser(null)).toBeNull();
    expect(parseLastUser("")).toBeNull();
    expect(parseLastUser("not json")).toBeNull();
    expect(parseLastUser("42")).toBeNull();
    expect(parseLastUser(JSON.stringify({ name: "No email" }))).toBeNull();
  });
});

describe("givenName", () => {
  it("takes the last word of the name", () => {
    expect(givenName({ name: "Nguyễn An Bình", email: "a@x.com" })).toBe("Bình");
    expect(givenName({ name: "  Luke ", email: "a@x.com" })).toBe("Luke");
  });
  it("falls back to the part before the @", () => {
    expect(givenName({ name: "", email: "luke@x.com" })).toBe("luke");
  });
});
