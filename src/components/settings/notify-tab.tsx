"use client";

import { SettingRow, settingRowsClass } from "@/components/settings/setting-row";
import { Switch } from "@/components/ui/switch";
import { NOTICE_GROUPS } from "@/config/notifications";
import { useNotifications } from "@/stores/notifications-store";

/** One switch per group of the bell. A group that is off never shows in the bell and never turns the red dot on. */
export function NotifyTab() {
  const off = useNotifications((s) => s.off);
  const setGroup = useNotifications((s) => s.setGroup);

  return (
    <div className={settingRowsClass}>
      {NOTICE_GROUPS.map((g) => (
        <SettingRow key={g.id} id={`nx-n-${g.id}`} title={g.label} description={g.desc}>
          <Switch checked={!off.includes(g.id)} onCheckedChange={(v) => setGroup(g.id, v)} aria-labelledby={`nx-n-${g.id}`} className="w-[52px] justify-center" />
        </SettingRow>
      ))}
      <p className="m-0 pt-3.5 text-[13px] leading-[1.45] text-muted">Thông báo được tính từ dữ liệu của bạn ngay trên máy này, không có âm thanh và không gửi thông báo ra ngoài trình duyệt. Mục nào đã đọc được nhớ trong 3 ngày.</p>
    </div>
  );
}
