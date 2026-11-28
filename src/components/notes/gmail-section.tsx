"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/icon";
import { GmailList } from "@/components/notes/gmail-list";
import { Button } from "@/components/ui/button";
import { GMAIL_COPY, GMAIL_ICONS } from "@/config/gmail";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { useNowMinute } from "@/hooks/use-now";
import { lastSyncLabel } from "@/lib/gmail";
import { useGmail } from "@/stores/gmail-store";
import { useUi } from "@/stores/ui-store";

function MailTile({ size }: { size: 36 | 40 }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center bg-accent/16 text-ink ${size === 40 ? "size-10 rounded-xl" : "size-9 rounded-[11px]"}`}
    >
      <Icon d={GMAIL_ICONS.mail} size={20} />
    </span>
  );
}

/**
 * Gmail at the top of the "Hộp thư" category: a card that offers to connect, or (once connected) a slim status bar
 * and the list of emails waiting. Choosing sources, syncing and disconnecting live in Cài đặt, tab Tài khoản.
 * It mounts when Hộp thư opens, which is when it asks for a sync (the store, and the server, decide whether one is due).
 */
export function GmailSection() {
  const router = useRouter();
  const loaded = useGmail((s) => s.loaded);
  const live = useGmail((s) => s.live);
  const connected = useGmail((s) => s.connected);
  const status = useGmail((s) => s.status);
  const busy = useGmail((s) => s.busy);
  const lastSyncAt = useGmail((s) => s.lastSyncAt);
  const seen = useGmail((s) => s.seen);
  const inbox = useGmail((s) => s.inbox);
  const connect = useGmail((s) => s.connect);
  const autoSync = useGmail((s) => s.autoSync);
  const now = useNowMinute();
  const { gmail: allowed } = useFeatureAccess();

  // Only when the owner allowed Gmail for this person: a person who is not allowed asks the server for nothing.
  useEffect(() => {
    if (allowed === true) autoSync();
  }, [autoSync, allowed]);

  const manage = () => {
    useUi.getState().setSettingsTab("account");
    router.push("/settings");
  };

  // The same card that offers to connect, with the button locked and the reason in place of the description.
  if (allowed === false) {
    return (
      <div className="mx-[22px] mt-3.5">
        <div className="flex flex-wrap items-center gap-3.5 rounded-[18px] border border-dashed border-card-line bg-card px-[18px] py-4">
          <MailTile size={40} />
          <div className="min-w-0 flex-[1_1_260px]">
            <div className="text-[15px] font-extrabold">{GMAIL_COPY.connectTitle}</div>
            <div id="nx-gm-locked" role="status" className="mt-0.5 text-[13px] leading-normal text-muted">
              {GMAIL_COPY.locked}
            </div>
          </div>
          <Button variant="primary" className="gap-2 px-5" disabled aria-describedby="nx-gm-locked">
            <Icon d={GMAIL_ICONS.lock} size={16} />
            {GMAIL_COPY.connectButton}
          </Button>
        </div>
      </div>
    );
  }

  // Nothing is drawn until the first answer: no card that flashes and then turns into the status bar.
  if (allowed === undefined || !loaded) return null;

  if (!connected) {
    return (
      <div className="mx-[22px] mt-3.5">
        <div className="flex flex-wrap items-center gap-3.5 rounded-[18px] border border-dashed border-card-line bg-card px-[18px] py-4">
          <MailTile size={40} />
          <div className="min-w-0 flex-[1_1_260px]">
            <div className="text-[15px] font-extrabold">{GMAIL_COPY.connectTitle}</div>
            <div className="mt-0.5 text-[13px] leading-normal text-muted">{GMAIL_COPY.connectBody}</div>
          </div>
          <Button variant="primary" className="px-5" onClick={connect}>
            {GMAIL_COPY.connectButton}
          </Button>
        </div>
      </div>
    );
  }

  if (status === "reauth") {
    return (
      <div className="mx-[22px] mt-3.5">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded-[18px] border border-danger-line bg-card px-4 py-2.5">
          <MailTile size={36} />
          <div className="min-w-0 flex-[1_1_180px]">
            <div className="text-sm font-extrabold">{GMAIL_COPY.reauthTitle}</div>
            <div role="status" className="text-[12.5px] text-muted">
              {GMAIL_COPY.reauthBody}
            </div>
          </div>
          <Button variant="primary" className="px-4" onClick={connect}>
            {GMAIL_COPY.reconnect}
          </Button>
        </div>
      </div>
    );
  }

  const statusText = busy ? GMAIL_COPY.fetching : lastSyncAt ? `Cập nhật lần cuối: ${lastSyncLabel(lastSyncAt, now?.getTime() ?? lastSyncAt)}` : GMAIL_COPY.never;

  return (
    <div className="mx-[22px] mt-3.5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 rounded-[18px] border border-card-line bg-card px-4 py-2.5">
        <MailTile size={36} />
        <div className="min-w-0 flex-[1_1_180px]">
          <div className="text-sm font-extrabold">{GMAIL_COPY.connected}</div>
          <div role="status" className="text-[12.5px] text-muted">
            {statusText}
          </div>
        </div>
        <Button className="px-3.5 text-[13px]" onClick={manage}>
          {GMAIL_COPY.manage}
        </Button>
      </div>
      {inbox.length > 0 && <GmailList items={inbox} />}
      {!busy && inbox.length === 0 && (live || seen > 0) && lastSyncAt > 0 && <p className="m-0 text-[13.5px] text-muted">{GMAIL_COPY.allSeen}</p>}
      {!live && <p className="m-0 text-xs text-muted">{GMAIL_COPY.preview}</p>}
    </div>
  );
}
