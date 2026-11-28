"use client";

import { useEffect } from "react";
import { SettingRow } from "@/components/settings/setting-row";
import { Button } from "@/components/ui/button";
import { GMAIL_COPY, GMAIL_ICONS } from "@/config/gmail";
import { Icon } from "@/components/icon";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import { useNowMinute } from "@/hooks/use-now";
import { lastSyncLabel } from "@/lib/gmail";
import { useGmail } from "@/stores/gmail-store";

/** Gmail in Cài đặt, tab Tài khoản: connect, or sync now and disconnect (the only place for those two). */
export function GmailRow() {
  const loaded = useGmail((s) => s.loaded);
  const connected = useGmail((s) => s.connected);
  const status = useGmail((s) => s.status);
  const busy = useGmail((s) => s.busy);
  const lastSyncAt = useGmail((s) => s.lastSyncAt);
  const connect = useGmail((s) => s.connect);
  const sync = useGmail((s) => s.sync);
  const disconnect = useGmail((s) => s.disconnect);
  const refresh = useGmail((s) => s.refresh);
  const now = useNowMinute();

  const { gmail: allowed } = useFeatureAccess();

  useEffect(() => {
    if (allowed === true) refresh();
  }, [refresh, allowed]);

  const reauth = connected && status === "reauth";
  const description =
    allowed === false
      ? GMAIL_COPY.locked
      : allowed === undefined || !loaded
        ? GMAIL_COPY.checking
        : !connected
          ? GMAIL_COPY.settingsOff
          : reauth
            ? `${GMAIL_COPY.reauthTitle} · ${GMAIL_COPY.reauthBody}`
            : busy
              ? GMAIL_COPY.fetching
              : `Đã kết nối · Cập nhật lần cuối: ${lastSyncAt ? lastSyncLabel(lastSyncAt, now?.getTime() ?? lastSyncAt) : "chưa có"}`;

  return (
    <SettingRow id="nx-r-gm" title="Gmail" description={<span role="status">{description}</span>}>
      {allowed === false && (
        <Button variant="primary" disabled aria-describedby="nx-r-gm-desc" className="gap-2 px-4">
          <Icon d={GMAIL_ICONS.lock} size={16} />
          {GMAIL_COPY.connectButton}
        </Button>
      )}
      {allowed === true && loaded && !connected && (
        <Button variant="primary" aria-describedby="nx-r-gm-desc" className="px-4" onClick={connect}>
          {GMAIL_COPY.connectButton}
        </Button>
      )}
      {allowed === true && loaded && reauth && (
        <>
          <Button variant="primary" aria-describedby="nx-r-gm-desc" className="px-4" onClick={connect}>
            {GMAIL_COPY.reconnect}
          </Button>
          <Button variant="danger" aria-describedby="nx-r-gm-desc" onClick={disconnect}>
            {GMAIL_COPY.disconnect}
          </Button>
        </>
      )}
      {allowed === true && loaded && connected && !reauth && (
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
