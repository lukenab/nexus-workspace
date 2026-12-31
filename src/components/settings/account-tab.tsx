"use client";

import { useState, useTransition } from "react";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { useProfile } from "@/hooks/use-profile";
import { DeleteAccountDialog } from "@/components/settings/delete-account-dialog";
import { BlockedSenders } from "@/components/settings/blocked-senders";
import { GmailRow } from "@/components/settings/gmail-row";
import { MavisRow } from "@/components/settings/mavis-row";
import { SettingRow, settingRowsClass } from "@/components/settings/setting-row";
import { SpotifyRow } from "@/components/settings/spotify-row";
import { Button } from "@/components/ui/button";
import { ACCOUNT_COPY } from "@/config/account";
import { MESSAGES } from "@/config/options";
import { ApiClientError } from "@/lib/api/client";
import { downloadExport } from "@/lib/account-api";
import { signOutAction } from "@/lib/auth/sign-out";
import { cn } from "@/lib/utils";
import { useNotes } from "@/stores/notes-store";
import { usePlan } from "@/stores/plan-store";
import { useUi } from "@/stores/ui-store";

export function AccountTab() {
  const notify = useUi((s) => s.notify);
  const clearPlan = usePlan((s) => s.clear);
  const clearNotes = useNotes((s) => s.clear);
  const [signingOut, startSignOut] = useTransition();
  // With a server the list is the person's real data, so a button that wipes the sample tasks must not be there.
  const hasServer = useDatabaseOn();
  const profile = useProfile();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const exportData = async () => {
    setExporting(true);
    try {
      await downloadExport();
      notify(ACCOUNT_COPY.exportDone);
    } catch (e) {
      notify(e instanceof ApiClientError ? e.message : ACCOUNT_COPY.exportOff);
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-3.5 pt-1.5 pb-4">
        <span
          aria-hidden="true"
          className="grid size-[52px] place-items-center rounded-full bg-accent text-xl font-extrabold text-accent-ink"
        >
          {profile.initial}
        </span>
        <span className="flex flex-col">
          <span className="text-base font-bold">{profile.name}</span>
          <span className="text-[13px] text-muted">{profile.provider}</span>
        </span>
      </div>

      <div className={cn(settingRowsClass, "border-t border-card-line")}>
        <GmailRow />
        {hasServer && <MavisRow />}
        <SpotifyRow />
        {hasServer && <BlockedSenders />}
        {hasServer && (
          <SettingRow id="nx-r-exp" title={ACCOUNT_COPY.exportTitle} description={ACCOUNT_COPY.exportText}>
            <Button aria-describedby="nx-r-exp-desc" disabled={exporting} onClick={() => void exportData()}>
              {exporting ? ACCOUNT_COPY.exportBusy : ACCOUNT_COPY.exportButton}
            </Button>
          </SettingRow>
        )}
        {!hasServer && (
          <SettingRow id="nx-r-clr" title="Xóa dữ liệu mẫu" description="Xóa các việc mẫu để bắt đầu với danh sách của bạn.">
            <Button
              aria-describedby="nx-r-clr-desc"
              onClick={() => {
                clearPlan();
                clearNotes();
                notify(MESSAGES.cleared);
              }}
            >
              Xóa dữ liệu mẫu
            </Button>
          </SettingRow>
        )}
      </div>

      <div className="mt-[18px] divide-y divide-danger-line rounded-card border border-danger-line px-4">
        <SettingRow id="nx-r-out" title="Đăng xuất" description="Thoát tài khoản trên thiết bị này.">
          <Button variant="danger" aria-describedby="nx-r-out-desc" disabled={signingOut} onClick={() => startSignOut(() => signOutAction())}>
            Đăng xuất
          </Button>
        </SettingRow>
        {hasServer && (
          <SettingRow id="nx-r-del" title={ACCOUNT_COPY.deleteTitle} description={ACCOUNT_COPY.deleteText}>
            <Button variant="danger" aria-describedby="nx-r-del-desc" onClick={() => setDeleting(true)}>
              {ACCOUNT_COPY.deleteButton}
            </Button>
          </SettingRow>
        )}
      </div>
      <DeleteAccountDialog open={deleting} onOpenChange={setDeleting} />
    </>
  );
}
