"use client";

import { FocusMusicPanel } from "@/components/relax/focus-music-panel";
import { PillTabs } from "@/components/relax/pill-tabs";
import { RelaxPanel } from "@/components/relax/relax-panel";
import { SpotifyPanel } from "@/components/relax/spotify-panel";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useUi } from "@/stores/ui-store";
import type { MusicTab } from "@/types/nexus";

const TABS: { id: MusicTab; label: string }[] = [
  { id: "spotify", label: "Spotify" },
  { id: "focus", label: "Nhạc tập trung" },
];

export function MusicPanel() {
  const tab = useUi((s) => s.musicTab);
  const setTab = useUi((s) => s.setMusicTab);

  return (
    <RelaxPanel aria-labelledby="nx-h-snd">
      <Tabs value={tab} onValueChange={(v) => setTab(v as MusicTab)} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="nx-h-snd" className="m-0 text-lg font-extrabold">
            Âm nhạc
          </h2>
          <PillTabs label="Nguồn âm thanh" tabs={TABS} />
        </div>
        <TabsContent value="spotify" className="flex flex-col gap-3">
          <SpotifyPanel />
        </TabsContent>
        <TabsContent value="focus" className="flex flex-col gap-3">
          <FocusMusicPanel />
        </TabsContent>
      </Tabs>
    </RelaxPanel>
  );
}
