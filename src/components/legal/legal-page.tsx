import Link from "next/link";
import type { ReactNode } from "react";
import { contactEmail, LEGAL_UPDATED } from "@/config/legal";

/** The frame of the public pages (privacy policy, terms): readable text on the theme background, no sidebar, no login needed. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-bg px-6 py-10 text-ink">
      <article className="mx-auto max-w-[720px] rounded-[24px] border border-panel-line bg-panel px-7 py-9 sm:px-10">
        <p className="m-0 mb-6 text-sm font-bold">
          <Link href="/login" className="text-accent no-underline hover:underline">
            ← Nexus
          </Link>
        </p>
        <h1 className="m-0 text-[30px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h1>
        <p className="mt-1.5 mb-7 text-sm text-muted">Cập nhật lần cuối: {LEGAL_UPDATED}</p>
        <div className="flex flex-col gap-6 text-[15px] leading-relaxed">{children}</div>
        <nav aria-label="Trang pháp lý" className="mt-10 flex flex-wrap gap-x-5 gap-y-2 border-t border-card-line pt-5 text-sm font-semibold">
          <Link href="/privacy" className="text-accent no-underline hover:underline">
            Chính sách quyền riêng tư
          </Link>
          <Link href="/terms" className="text-accent no-underline hover:underline">
            Điều khoản sử dụng
          </Link>
        </nav>
      </article>
    </main>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="m-0 text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export const P = ({ children }: { children: ReactNode }) => <p className="m-0">{children}</p>;

export const Ul = ({ children }: { children: ReactNode }) => <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5">{children}</ul>;

/** "Liên hệ": the address set in CONTACT_EMAIL, or a plain sentence while none is set. */
export function Contact() {
  const email = contactEmail();
  return email ? (
    <P>
      Mọi câu hỏi hoặc yêu cầu về dữ liệu của bạn, hãy gửi tới{" "}
      <a href={`mailto:${email}`} className="font-semibold text-accent">
        {email}
      </a>
      .
    </P>
  ) : (
    <P>Mọi câu hỏi hoặc yêu cầu về dữ liệu của bạn, hãy liên hệ chủ dịch vụ (địa chỉ liên hệ đang được cập nhật).</P>
  );
}
