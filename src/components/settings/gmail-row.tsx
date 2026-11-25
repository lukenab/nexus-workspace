"use client";

import { SettingRow } from "@/components/settings/setting-row";
import { Button } from "@/components/ui/button";
import { GMAIL_COPY } from "@/config/gmail";
import { useNowMinute } from "@/hooks/use-now";
import { lastSyncLabel } from "@/lib/gmail";
import { useGmail } from "@/stores/gmail-store";

/** Gmail in Cài đặt, tab Tài khoản: connect, or sync now and disconnect (the only place for those two). */
export function GmailRow() {
  const connected = useGmail((s) => s.connected);
  const busy = useGmail((s) => s.busy);
  const lastSyncAt = useGmail((s) => s.lastSyncAt);
  const connect = useGmail((s) => s.connect);
  const sync = useGmail((s) => s.sync);
  const disconnect = useGmail((s) => s.disconnect);
  const now = useNowMinute();

  const description = !connected
    ? GMAIL_COPY.settingsOff
    : busy
      ? GMAIL_COPY.fetching
      : `Đã kết nối · Cập nhật lần cuối: ${lastSyncAt ? lastSyncLabel(lastSyncAt, now?.getTime() ?? lastSyncAt) : "chưa có"}`;

  return (
    <SettingRow id="nx-r-gm" title="Gmail" description={<span role="status">{description}</span>}>
      {!connected ? (
        <Button variant="primary" aria-describedby="nx-r-gm-desc" className="px-4" onClick={connect}>
          {GMAIL_COPY.connectButton}
        </Button>
      ) : (
        <>
          <Button aria-describedby="nx-r-gm-desc" disabled={busy} onClick={sync}>
            {busy ? GMAIL_COPY.syncing : GMAIL_COPY.sync}
          </Button>
          <Button variant="danger" aria-describedby="nx-r-gm-desc" onClick={disconnect}>
            {GMAIL_COPY.disconnect}
          </Button>
        </>
      )}
    </SettingRow>
  );
}
