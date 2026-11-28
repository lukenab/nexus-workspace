"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useProfile } from "@/hooks/use-profile";
import { signOutAction } from "@/lib/auth/sign-out";
import { useUi } from "@/stores/ui-store";
import type { SettingsTab } from "@/types/nexus";

export function AvatarMenu() {
  const router = useRouter();
  const profile = useProfile();
  const setSettingsTab = useUi((s) => s.setSettingsTab);
  const [signingOut, startSignOut] = useTransition();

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
        {profile.initial}
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Tài khoản">
        <div className="mb-1 border-b border-card-line px-3 pt-2 pb-2.5">
          <div className="text-sm font-bold">{profile.name}</div>
          <div className="text-xs text-muted">{profile.provider}</div>
        </div>
        <DropdownMenuItem onClick={() => openSettings("account")}>Tài khoản và dữ liệu</DropdownMenuItem>
        <DropdownMenuItem onClick={() => openSettings("ui")}>Cài đặt</DropdownMenuItem>
        <DropdownMenuItem variant="danger" disabled={signingOut} onClick={() => startSignOut(() => signOutAction())}>
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
