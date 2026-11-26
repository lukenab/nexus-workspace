import type { Ref } from "react";
import Link from "next/link";
import { GoogleButton } from "@/components/login/google-button";
import { LogoDraw } from "@/components/login/logo-draw";
import { givenName, type LastUser } from "@/lib/last-user";

type Props = {
  /** Part of the day ("buổi sáng"), empty on the server (the visitor's clock is unknown there). */
  part: string;
  /** Who signed in last on this browser, if anyone. */
  user: LastUser | null;
  loading: boolean;
  leaving: boolean;
  shake: boolean;
  error: string | null;
  cardRef: Ref<HTMLDivElement>;
  onShakeEnd: () => void;
  onSignIn: () => void;
  onOtherAccount: () => void;
};

/** Avatar from Google, or the first letter when there is no picture (or it fails to load). */
function Avatar({ user }: { user: LastUser }) {
  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();
  return (
    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-linear-to-br from-[#2a8f9a] to-[#1f6f78] text-[17px] font-extrabold text-white">
      {user.image ? (
        // Google profile pictures come from another origin; a plain <img> avoids image-domain config for a 40px avatar.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.image} alt="" width={40} height={40} referrerPolicy="no-referrer" className="size-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}

/** Glass card: logo, greeting, the Google button, the error box and a note. */
export function LoginCard({ part, user, loading, leaving, shake, error, cardRef, onShakeEnd, onSignIn, onOtherAccount }: Props) {
  const greeting = user ? `Chào mừng trở lại, ${givenName(user)}` : part ? `Chào ${part}` : "Xin chào";
  const subtitle = user ? "Tiếp tục với tài khoản của bạn để vào Nexus." : "Đăng nhập để mở không gian kế hoạch của bạn.";

  return (
    <div
      ref={cardRef}
      data-shake={shake ? "" : undefined}
      data-leaving={leaving ? "" : undefined}
      onAnimationEnd={(e) => e.animationName === "lg-shake" && onShakeEnd()}
      className="lg-card"
    >
      <div className="lg-glow" aria-hidden="true" />

      <div className="flex items-center gap-3">
        <LogoDraw />
        <span className="lg-st lg-d1 text-[28px] font-extrabold tracking-[-0.02em]">Nexus</span>
      </div>

      <h1 id="lg-title" className="lg-st lg-d2 mt-[22px] mb-1.5 text-center text-2xl leading-tight font-bold">
        {greeting}
      </h1>
      <p className="lg-st lg-d2 mb-6 text-center text-sm leading-normal text-muted">{subtitle}</p>

      {user && (
        <div className="lg-st lg-d3 mb-3.5 flex w-full items-center gap-3 rounded-[18px] border border-card-line bg-card px-3.5 py-2.5">
          <Avatar user={user} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-bold">{user.name || givenName(user)}</span>
            <span className="truncate text-[13px] text-muted">{user.email}</span>
          </span>
        </div>
      )}

      <div className="lg-st lg-d3 w-full">
        <GoogleButton
          label={loading ? "Đang đăng nhập…" : user ? "Tiếp tục với Google" : "Đăng nhập với Google"}
          loading={loading}
          onClick={onSignIn}
        />
      </div>

      <div role="alert" aria-live="polite" className="w-full">
        {error && (
          <p className="lg-err lg-pop mt-3.5 mb-0 flex items-start gap-2.5 rounded-[14px] px-3.5 py-2.5 text-[13px] leading-snug font-medium">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-px shrink-0">
              <path d="M12 8v5M12 16.5h.01M10.3 3.9L2.4 17.6A2 2 0 0 0 4.1 20.6h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
            </svg>
            <span>{error}</span>
          </p>
        )}
      </div>

      {user && (
        <button
          type="button"
          disabled={loading}
          onClick={onOtherAccount}
          className="lg-link lg-st lg-d4 mt-2.5 inline-flex min-h-11 items-center rounded-full border-0 bg-transparent px-3.5 text-[13px] font-semibold text-accent"
        >
          Dùng tài khoản khác
        </button>
      )}

      <p className={`lg-st lg-d4 mb-0 text-center text-xs leading-relaxed text-muted ${user ? "mt-2" : "mt-5"}`}>
        Bằng việc tiếp tục, bạn đồng ý với{" "}
        <Link href="/terms" className="font-semibold text-accent underline-offset-2 hover:underline">
          Điều khoản
        </Link>{" "}
        và{" "}
        <Link href="/privacy" className="font-semibold text-accent underline-offset-2 hover:underline">
          Chính sách quyền riêng tư
        </Link>{" "}
        của Nexus.
      </p>
    </div>
  );
}
