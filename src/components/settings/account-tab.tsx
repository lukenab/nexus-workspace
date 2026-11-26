"use client";

import { useTransition } from "react";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { GmailRow } from "@/components/settings/gmail-row";
import { SettingRow, settingRowsClass } from "@/components/settings/setting-row";
import { SpotifyRow } from "@/components/settings/spotify-row";
import { Button } from "@/components/ui/button";
import { MESSAGES, PROFILE } from "@/config/options";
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

  return (
    <>
      <div className="flex items-center gap-3.5 pt-1.5 pb-4">
        <span
          aria-hidden="true"
          className="grid size-[52px] place-items-center rounded-full bg-accent text-xl font-extrabold text-accent-ink"
        >
          {PROFILE.initial}
        </span>
        <span className="flex flex-col">
          <span className="text-base font-bold">{PROFILE.name}</span>
          <span className="text-[13px] text-muted">{PROFILE.provider}</span>
        </span>
      </div>

      <div className={cn(settingRowsClass, "border-t border-card-line")}>
        <GmailRow />
        <SpotifyRow />
        <SettingRow id="nx-r-exp" title="Xuất dữ liệu" description="Tải toàn bộ việc, ghi chú và thói quen dưới dạng file JSON.">
          <Button aria-describedby="nx-r-exp-desc" onClick={() => notify(MESSAGES.export)}>
            Xuất JSON
          </Button>
        </SettingRow>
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

      <div className="mt-[18px] rounded-card border border-danger-line px-4 py-3.5">
        <SettingRow id="nx-r-out" title="Đăng xuất" description="Thoát tài khoản trên thiết bị này." className="py-0">
          <Button variant="danger" aria-describedby="nx-r-out-desc" disabled={signingOut} onClick={() => startSignOut(() => signOutAction())}>
            Đăng xuất
          </Button>
        </SettingRow>
      </div>
    </>
  );
}
