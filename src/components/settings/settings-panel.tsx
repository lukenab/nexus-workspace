"use client";

import type { ComponentType } from "react";
import { Icon } from "@/components/icon";
import { AccountTab } from "@/components/settings/account-tab";
import { AppearanceTab } from "@/components/settings/appearance-tab";
import { LearnTab } from "@/components/settings/learn-tab";
import { NotifyTab } from "@/components/settings/notify-tab";
import { RemindersTab } from "@/components/settings/reminders-tab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SETTINGS_TABS } from "@/config/options";
import { useUi } from "@/stores/ui-store";
import type { SettingsTab } from "@/types/nexus";

const TAB_CONTENT: Record<SettingsTab, ComponentType> = {
  ui: AppearanceTab,
  remind: RemindersTab,
  learn: LearnTab,
  notify: NotifyTab,
  account: AccountTab,
};

/** Vertical tab rail + panel (ARIA tabs via Base UI). The active tab lives in the UI store. */
export function SettingsPanel() {
  const tab = useUi((s) => s.settingsTab);
  const setTab = useUi((s) => s.setSettingsTab);

  return (
    <section aria-label="Cài đặt" className="glass w-full max-w-[940px] shrink-0 overflow-hidden">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as SettingsTab)}
        orientation="vertical"
        className="flex flex-wrap"
      >
        <TabsList
          aria-label="Nhóm cài đặt"
          className="flex max-w-full flex-[1_1_200px] flex-col gap-1 border-r border-card-line bg-tab-rail px-3 py-4"
        >
          {SETTINGS_TABS.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              <Icon d={t.icon} size={18} />
              <span>{t.label}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {SETTINGS_TABS.map((t) => {
          const Content = TAB_CONTENT[t.id];
          return (
            <TabsContent key={t.id} value={t.id} className="min-w-0 flex-[999_1_440px] px-[26px] pt-5 pb-[22px]">
              {/* "Giao diện" starts with the scenes: its title and its line only took the room the pictures need (the tab on the left already says where this is). */}
              {t.id !== "ui" && (
                <>
                  <h2 className="m-0 mb-1 text-xl font-extrabold">{t.label}</h2>
                  <p className="m-0 mb-3.5 text-sm text-muted">{t.desc}</p>
                </>
              )}
              <Content />
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}
