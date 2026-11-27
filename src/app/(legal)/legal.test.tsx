import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import PrivacyPage from "@/app/(legal)/privacy/page";
import TermsPage from "@/app/(legal)/terms/page";
import { contactEmail, LEGAL_UPDATED } from "@/config/legal";

afterEach(() => {
  delete process.env.CONTACT_EMAIL;
});

describe("public pages", () => {
  it("the privacy policy says what is collected, where it goes and how to ask for deletion", () => {
    const html = renderToStaticMarkup(<PrivacyPage />);
    expect(html).toContain("Chính sách quyền riêng tư");
    expect(html).toContain(LEGAL_UPDATED);
    for (const word of ["Google", "localStorage", "Neon", "Vercel", "Sentry", "Upstash", "gmail.readonly", "Limited Use", "myaccount.google.com/permissions", "Gemini API", "Cloudflare R2", "Tạo bộ thẻ bằng AI"]) expect(html).toContain(word);
    expect(html).toContain("không bán dữ liệu");
  });
  it("the terms say it is a trial and link to the privacy policy", () => {
    const html = renderToStaticMarkup(<TermsPage />);
    expect(html).toContain("Điều khoản sử dụng");
    expect(html).toContain("giai đoạn thử nghiệm");
    expect(html).toContain('href="/privacy"');
  });
  it("each links to the other and back to the sign-in page", () => {
    for (const page of [<PrivacyPage key="p" />, <TermsPage key="t" />]) {
      const html = renderToStaticMarkup(page);
      expect(html).toContain('href="/privacy"');
      expect(html).toContain('href="/terms"');
      expect(html).toContain('href="/login"');
    }
  });
  it("shows the contact address only when CONTACT_EMAIL is set, and says so plainly when it is not", () => {
    expect(renderToStaticMarkup(<PrivacyPage />)).toContain("đang được cập nhật");
    process.env.CONTACT_EMAIL = "hello@example.com";
    const html = renderToStaticMarkup(<PrivacyPage />);
    expect(html).toContain('href="mailto:hello@example.com"');
    expect(html).not.toContain("đang được cập nhật");
  });
  it("reads CONTACT_EMAIL trimmed, and treats blank as not set", () => {
    expect(contactEmail({ CONTACT_EMAIL: " a@b.com " })).toBe("a@b.com");
    expect(contactEmail({ CONTACT_EMAIL: "  " })).toBeNull();
    expect(contactEmail({})).toBeNull();
  });
});
