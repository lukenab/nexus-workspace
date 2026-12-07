"use client";

import { useState } from "react";
import { Segmented } from "@/components/settings/segmented";
import { SettingRow, settingRowsClass } from "@/components/settings/setting-row";
import { MenuSelect } from "@/components/ui/menu-select";
import { Switch } from "@/components/ui/switch";
import { QUIET_FROM_TIMES, QUIET_TO_TIMES, REMIND_BEFORE, REMIND_TIMES } from "@/config/options";
import { useSettings } from "@/stores/settings-store";
import { useUi } from "@/stores/ui-store";

const BEFORE_OPTIONS = REMIND_BEFORE.map((m) => ({ id: m, label: m === 0 ? "Đúng giờ" : `${m} phút` }));
const timeOptions = (times: string[]) => times.map((time) => ({ id: time, label: time }));

/** What the browser says about notices of the system: whether it can show them, and whether the person allowed or refused them. */
const permission = (): "unsupported" | NotificationPermission => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

/**
 * Cài đặt → Nhắc việc: the reminders of tasks (lib/reminders.ts). A task with a time is reminded `Nhắc trước` minutes ahead, in the bell and with a toast; the morning summary says
 * how many tasks are due today; the quiet hours keep sound, toasts and notices of the system away at night. The notice of the system asks the browser for permission only here, when it is switched on.
 */
export function RemindersTab() {
  const { remindAt, remindBefore, chime, remindOn, desktopNotify, quietOn, quietFrom, quietTo, digestOn, set } = useSettings();
  const notify = useUi((s) => s.notify);
  const [perm, setPerm] = useState(permission);

  const switchDesktop = async (on: boolean) => {
    if (!on) return set("desktopNotify", false);
    if (typeof Notification === "undefined") return notify("Trình duyệt này không có thông báo trên máy.");
    const result = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    setPerm(result);
    if (result !== "granted") return notify("Trình duyệt chưa cho phép thông báo. Hãy cho phép trong cài đặt của trang rồi bật lại.");
    set("desktopNotify", true);
  };

  return (
    <div className={settingRowsClass}>
      <SettingRow id="nx-r-on" title="Nhắc việc đúng giờ" description="Báo trong chuông và bằng một thông báo nhỏ khi một việc có giờ sắp đến. Mỗi lời nhắc chỉ báo một lần.">
        <Switch checked={remindOn} onCheckedChange={(v) => set("remindOn", v)} aria-labelledby="nx-r-on" className="w-[52px] justify-center" />
      </SettingRow>

      <SettingRow id="nx-r-bf" title="Nhắc trước" description="Báo trước bao lâu khi đến giờ của một việc. Từng việc có thể chọn khác trong phần chi tiết của việc.">
        <Segmented labelledBy="nx-r-bf" value={remindBefore} options={BEFORE_OPTIONS} onChange={(v) => set("remindBefore", v)} />
      </SettingRow>

      <SettingRow id="nx-r-at" title="Giờ nhắc mặc định" description="Giờ của tóm tắt buổi sáng, và giờ nhắc cho một việc chỉ có ngày mà bạn đã chọn nhắc.">
        <MenuSelect label="Giờ nhắc mặc định" value={remindAt} options={timeOptions(REMIND_TIMES)} onChange={(time) => set("remindAt", time)} className="min-h-11 min-w-[110px] text-sm" />
      </SettingRow>

      <SettingRow id="nx-r-digest" title="Tóm tắt buổi sáng" description="Một thông báo mỗi sáng, đúng giờ nhắc mặc định, nói hôm nay có bao nhiêu việc đến hạn. Việc chỉ có ngày không nhắc riêng.">
        <Switch checked={digestOn} onCheckedChange={(v) => set("digestOn", v)} aria-labelledby="nx-r-digest" className="w-[52px] justify-center" />
      </SettingRow>

      <SettingRow id="nx-r-quiet" title="Giờ yên lặng" description="Trong khoảng này không có tiếng chuông, thông báo nhỏ hay thông báo trên máy. Chuông thông báo vẫn có đủ.">
        <Switch checked={quietOn} onCheckedChange={(v) => set("quietOn", v)} aria-labelledby="nx-r-quiet" className="w-[52px] justify-center" />
        {quietOn && (
          <>
            <MenuSelect label="Bắt đầu yên lặng" value={quietFrom} options={timeOptions(QUIET_FROM_TIMES)} onChange={(t) => set("quietFrom", t)} className="min-h-11 min-w-[92px] text-sm" />
            <span aria-hidden="true" className="text-sm text-muted">
              đến
            </span>
            <MenuSelect label="Hết yên lặng" value={quietTo} options={timeOptions(QUIET_TO_TIMES)} onChange={(t) => set("quietTo", t)} className="min-h-11 min-w-[92px] text-sm" />
          </>
        )}
      </SettingRow>

      <SettingRow
        id="nx-r-desktop"
        title="Thông báo trên máy"
        description={perm === "denied" ? "Trình duyệt đang chặn thông báo của trang này. Hãy cho phép trong cài đặt của trang, rồi bật lại." : perm === "unsupported" ? "Trình duyệt này không có thông báo trên máy." : "Hiện thông báo của hệ điều hành khi bạn đang ở cửa sổ khác. Tối đa 5 thông báo mỗi ngày; cần Nexus còn mở trong trình duyệt."}
      >
        <Switch checked={desktopNotify && perm === "granted"} onCheckedChange={(v) => void switchDesktop(v)} aria-labelledby="nx-r-desktop" className="w-[52px] justify-center" />
      </SettingRow>

      <SettingRow id="nx-r-chime" title="Âm báo" description="Phát tiếng chuông khi có lời nhắc và khi Pomodoro chuyển giai đoạn.">
        <Switch checked={chime} onCheckedChange={(v) => set("chime", v)} aria-labelledby="nx-r-chime" className="w-[52px] justify-center" />
      </SettingRow>
    </div>
  );
}
