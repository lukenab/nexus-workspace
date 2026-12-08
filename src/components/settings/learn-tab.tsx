"use client";

import { SettingRow, settingRowsClass } from "@/components/settings/setting-row";
import { MenuSelect } from "@/components/ui/menu-select";
import { LEARN_SETTINGS_COPY } from "@/config/learn";
import { useSettings } from "@/stores/settings-store";

const choices = (values: readonly number[]) => values.map((n) => ({ id: String(n), label: n === 0 ? LEARN_SETTINGS_COPY.noLimit : String(n) }));

/**
 * Cài đặt → Học tập: how many items one day of Ôn tập takes in (`planDay` in lib/learn.ts): new items and items to review each have a limit, and what is over it waits for the next days.
 * "Ôn" and "Học" on a single deck are not limited.
 */
export function LearnTab() {
  const { learnNew, learnReview, set } = useSettings();
  return (
    <div className={settingRowsClass}>
      <SettingRow id="nx-l-new" title={LEARN_SETTINGS_COPY.newTitle} description={LEARN_SETTINGS_COPY.newDesc}>
        <MenuSelect label={LEARN_SETTINGS_COPY.newTitle} value={String(learnNew)} options={choices(LEARN_SETTINGS_COPY.newChoices)} onChange={(v) => set("learnNew", Number(v))} className="min-h-11 min-w-[150px] text-sm" />
      </SettingRow>
      <SettingRow id="nx-l-review" title={LEARN_SETTINGS_COPY.reviewTitle} description={LEARN_SETTINGS_COPY.reviewDesc}>
        <MenuSelect label={LEARN_SETTINGS_COPY.reviewTitle} value={String(learnReview)} options={choices(LEARN_SETTINGS_COPY.reviewChoices)} onChange={(v) => set("learnReview", Number(v))} className="min-h-11 min-w-[150px] text-sm" />
      </SettingRow>
      <p className="m-0 pt-3.5 text-[13px] leading-[1.45] text-muted">{LEARN_SETTINGS_COPY.note}</p>
    </div>
  );
}
