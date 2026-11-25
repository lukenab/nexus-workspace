"use client";

import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { GMAIL_COPY, GMAIL_ICONS, GMAIL_MESSAGES } from "@/config/gmail";
import { gmailMessageUrl, senderColor, senderInitial } from "@/lib/gmail";
import { useGmail } from "@/stores/gmail-store";
import { useUi } from "@/stores/ui-store";
import type { GmailItem } from "@/types/gmail";

const GHOST = "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-ink/10 hover:text-ink";

/** Ghost icon button: no fill, no border, the muted color; a soft fill only on hover. 44px. */
function RowButton({ label, d, onClick }: { label: string; d: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={GHOST}>
      <Icon d={d} size={18} strokeWidth={2} />
    </button>
  );
}

/** The same ghost button as a real link (opens in a new tab): middle click, copy link and the keyboard all work. */
function RowLink({ label, d, href }: { label: string; d: string; href: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label} title={label} className={GHOST}>
      <Icon d={d} size={18} strokeWidth={2} />
    </a>
  );
}

function EmailRow({ email }: { email: GmailItem }) {
  const googleEmail = useGmail((s) => s.googleEmail);
  const save = useGmail((s) => s.save);
  const skip = useGmail((s) => s.skip);
  const notify = useUi((s) => s.notify);

  return (
    <li className="gm-row">
      <span className="gm-from flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          // The sender's color is data (from the habit palette): a soft tint behind the letter.
          style={{ "--hc": senderColor(email.id) } as CSSProperties}
          className="grid size-7 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--hc)_22%,transparent)] text-xs font-extrabold"
        >
          {senderInitial(email.from)}
        </span>
        <span className="min-w-0 truncate text-[13.5px] font-bold whitespace-nowrap">{email.from}</span>
      </span>
      <span className="gm-subj min-w-0 truncate text-sm font-bold whitespace-nowrap">{email.subject}</span>
      <span className="gm-snip min-w-0 truncate text-[13px] whitespace-nowrap text-muted">{email.snippet}</span>
      <span className="gm-time truncate text-right text-[12.5px] whitespace-nowrap text-muted tabular-nums">{email.time}</span>
      <span className="gm-act flex items-center gap-0.5">
        <RowButton label={GMAIL_COPY.save(email.subject)} d={GMAIL_ICONS.bookmark} onClick={() => save(email.id)} />
        <RowButton label={GMAIL_COPY.skip(email.subject)} d={GMAIL_ICONS.close} onClick={() => skip(email.id)} />
        {email.messageId ? (
          <RowLink label={GMAIL_COPY.open(email.subject)} d={GMAIL_ICONS.external} href={gmailMessageUrl(email.messageId, googleEmail)} />
        ) : (
          <RowButton label={GMAIL_COPY.open(email.subject)} d={GMAIL_ICONS.external} onClick={() => notify(GMAIL_MESSAGES.openPreview)} />
        )}
      </span>
    </li>
  );
}

/** Emails waiting to be looked at: one row each, on its own (no heading, no counter, no bulk buttons). */
export function GmailList({ items }: { items: GmailItem[] }) {
  return (
    <ul className="gm-list m-0 list-none overflow-hidden rounded-2xl border border-card-line bg-card p-0">
      {items.map((m) => (
        <EmailRow key={m.id} email={m} />
      ))}
    </ul>
  );
}
