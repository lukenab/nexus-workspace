"use client";

import { Segmented } from "@/components/settings/segmented";
import { SettingRow, settingRowsClass } from "@/components/settings/setting-row";
import { MenuSelect } from "@/components/ui/menu-select";
import { Switch } from "@/components/ui/switch";
import { REMIND_BEFORE, REMIND_TIMES } from "@/config/options";
import { useSettings } from "@/stores/settings-store";

const BEFORE_OPTIONS = REMIND_BEFORE.map((m) => ({ id: m, label: `${m} phút` }));

export function RemindersTab() {
  const { remindAt, remindBefore, chime, set } = useSettings();

  return (
    <div className={settingRowsClass}>
      <SettingRow id="nx-r-at" title="Giờ nhắc mặc định" description="Giờ nhắc cho việc chưa đặt giờ cụ thể.">
        <MenuSelect label="Giờ nhắc mặc định" value={remindAt} options={REMIND_TIMES.map((time) => ({ id: time, label: time }))} onChange={(time) => set("remindAt", time)} className="min-h-11 min-w-[110px] text-sm" />
      </SettingRow>

      <SettingRow id="nx-r-bf" title="Nhắc trước" description="Báo trước khi đến giờ của một việc.">
        <Segmented labelledBy="nx-r-bf" value={remindBefore} options={BEFORE_OPTIONS} onChange={(v) => set("remindBefore", v)} />
      </SettingRow>

      <SettingRow id="nx-r-chime" title="Âm báo" description="Phát tiếng chuông khi đến giờ nhắc và khi Pomodoro chuyển giai đoạn.">
        <Switch
          checked={chime}
          onCheckedChange={(v) => set("chime", v)}
          aria-labelledby="nx-r-chime"
          className="w-[52px] justify-center"
        />
      </SettingRow>
    </div>
  );
}
