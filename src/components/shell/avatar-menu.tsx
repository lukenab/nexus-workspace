"use client";

import { useRouter } from "next/navigation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MESSAGES, PROFILE } from "@/config/options";
import { useUi } from "@/stores/ui-store";
import type { SettingsTab } from "@/types/nexus";

export function AvatarMenu() {
  const router = useRouter();
  const setSettingsTab = useUi((s) => s.setSettingsTab);
  const notify = useUi((s) => s.notify);

  const openSettings = (tab: SettingsTab) => {
    setSettingsTab(tab);
    router.push("/settings");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Tài khoản"
        className="size-11 rounded-pill border-2 border-card bg-accent p-0 text-[17px] font-extrabold text-accent-ink"
      >
        {PROFILE.initial}
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Tài khoản">
        <div className="mb-1 border-b border-card-line px-3 pt-2 pb-2.5">
          <div className="text-sm font-bold">{PROFILE.name}</div>
          <div className="text-xs text-muted">{PROFILE.provider}</div>
        </div>
        <DropdownMenuItem onClick={() => openSettings("account")}>Tài khoản và dữ liệu</DropdownMenuItem>
        <DropdownMenuItem onClick={() => openSettings("ui")}>Cài đặt</DropdownMenuItem>
        <DropdownMenuItem variant="danger" onClick={() => notify(MESSAGES.signOut)}>
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
