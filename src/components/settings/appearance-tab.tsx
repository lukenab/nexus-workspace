"use client";

import { useEffect, useState } from "react";
import { MotionLevelSlider } from "@/components/motion-level-slider";
import { ScenePreview } from "@/components/settings/scene-preview";
import { SceneCards } from "@/components/settings/scene-cards";
import { Segmented } from "@/components/settings/segmented";
import { SettingRow, SettingValue, settingRowsClass } from "@/components/settings/setting-row";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { LEVEL_DESCRIPTIONS, LEVEL_LABELS } from "@/config/motion";
import { THEME_OPTIONS } from "@/config/options";
import { useResolvedTheme } from "@/hooks/use-resolved-theme";
import { loadSceneMarkup, preloadScenes } from "@/lib/scene-client";
import { withTransition } from "@/lib/scene-transition";
import { useSettings } from "@/stores/settings-store";
import type { SceneName } from "@/types/nexus";

export function AppearanceTab() {
  const { themeMode, scene, veil, blur, level, calmAtWork, mobileMotion, set } = useSettings();
  const veilPct = Math.round(veil * 100);
  const theme = useResolvedTheme();
  // the scene a card is pointed at: the picture above shows it before it is chosen
  const [preview, setPreview] = useState<SceneName | null>(null);

  // the scenes are fetched while the person is here, so choosing one finds it ready and the change is one dissolve
  useEffect(() => preloadScenes(), []);

  /** The scene is changed in one dissolve once its drawing is here (if it cannot be fetched it is changed anyway: the page keeps the one it has). */
  const chooseScene = (next: SceneName) => {
    if (next === scene) return;
    const apply = () => withTransition(() => set("scene", next));
    loadSceneMarkup(next).then(apply, apply);
  };

  return (
    <>
      <ScenePreview scene={preview ?? scene} chosen={scene} theme={theme} />
      <div className={settingRowsClass}>
        <section className="py-3.5">
          <div id="nx-r-scene" className="text-sm font-bold">
            Cảnh nền
          </div>
          <div id="nx-r-scene-desc" className="mt-0.5 mb-3 text-[13px] leading-[1.45] text-muted">
            Mỗi cảnh có bản sáng và tối. Rê chuột vào một cảnh để xem thử ở trên.
          </div>
          <SceneCards labelledBy="nx-r-scene" value={scene} onChange={chooseScene} onPreview={setPreview} />
        </section>

        <SettingRow id="nx-r-theme" title="Chủ đề" description="Tự động: giao diện tối từ 18:00 đến 6:00.">
          <Segmented labelledBy="nx-r-theme" value={themeMode} options={THEME_OPTIONS} onChange={(v) => withTransition(() => set("themeMode", v))} />
        </SettingRow>

        <SettingRow id="nx-r-veil" title="Độ đục lớp phủ" description="Lớp màu phủ lên nền giúp chữ dễ đọc hơn.">
          <Slider
            value={veilPct}
            onValueChange={(v) => set("veil", v / 100)}
            min={0}
            max={70}
            step={5}
            aria-labelledby="nx-r-veil"
            getAriaValueText={(v) => `${v}%`}
            className="w-auto min-w-[120px] flex-auto"
          />
          <SettingValue>{veilPct}%</SettingValue>
        </SettingRow>

        <SettingRow id="nx-r-blur" title="Độ nhòe nền" description="Làm mờ cảnh nền để nội dung nổi bật.">
          <Slider
            value={blur}
            onValueChange={(v) => set("blur", v)}
            min={0}
            max={12}
            step={1}
            aria-labelledby="nx-r-blur"
            getAriaValueText={(v) => `${v} px`}
            className="w-auto min-w-[120px] flex-auto"
          />
          <SettingValue>{blur} px</SettingValue>
        </SettingRow>

        <SettingRow id="nx-r-lv" title="Chuyển động nền" description={LEVEL_DESCRIPTIONS[scene][level]}>
          <MotionLevelSlider labelledBy="nx-r-lv" className="w-auto min-w-[120px] flex-auto" />
          <SettingValue>{LEVEL_LABELS[level]}</SettingValue>
        </SettingRow>

        <SettingRow
          id="nx-r-calm"
          title="Giảm chuyển động khi làm việc"
          description="Các trang làm việc tối đa mức Nhẹ. Relax luôn dùng đúng mức đã chọn."
        >
          <Switch
            checked={calmAtWork}
            onCheckedChange={(v) => set("calmAtWork", v)}
            aria-labelledby="nx-r-calm"
            className="w-[52px] justify-center"
          />
        </SettingRow>

        <SettingRow
          id="nx-r-mob"
          title="Chuyển động nền trên điện thoại"
          description="Mặc định cảnh nền đứng yên trên điện thoại để máy mượt và đỡ tốn pin. Bật nếu máy của bạn chạy tốt."
          className="hidden phone:flex"
        >
          <Switch
            checked={mobileMotion}
            onCheckedChange={(v) => set("mobileMotion", v)}
            aria-labelledby="nx-r-mob"
            className="w-[52px] justify-center"
          />
        </SettingRow>
      </div>
    </>
  );
}
