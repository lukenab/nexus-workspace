"use client";

import { TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Compact pill tablist used in the Relax panel headers (Âm nhạc, Hẹn giờ). */
export function PillTabs<T extends string>({ label, tabs }: { label: string; tabs: { id: T; label: string }[] }) {
  return (
    <TabsList aria-label={label} className="flex gap-0.5 rounded-[20px] bg-track p-[3px]">
      {tabs.map((t) => (
        <TabsTrigger key={t.id} value={t.id} className="min-h-[34px] w-auto gap-0 rounded-[17px] px-3 text-[13px] font-bold">
          {t.label}
        </TabsTrigger>
      ))}
    </TabsList>
  );
}
