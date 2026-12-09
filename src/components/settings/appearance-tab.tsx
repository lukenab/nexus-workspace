"use client";

import { useEffect } from "react";
import { MotionLevelDescription } from "@/components/motion-level-description";
import { MotionLevelSlider } from "@/components/motion-level-slider";
import { SceneCards } from "@/components/settings/scene-cards";
import { Segmented } from "@/components/settings/segmented";
import { SettingRow, SettingValue, settingRowsClass } from "@/components/settings/setting-row";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { LEVEL_LABELS } from "@/config/motion";
import { THEME_OPTIONS } from "@/config/options";
import { cn } from "@/lib/utils";
import { loadSceneMarkup, preloadScenes } from "@/lib/scene-client";
import { withTransition } from "@/lib/scene-transition";
import { useSettings } from "@/stores/settings-store";
import type { SceneName } from "@/types/nexus";

export function AppearanceTab() {
  const { themeMode, scene, veil, blur, level, calmAtWork, mobileMotion, set } = useSettings();
  const veilPct = Math.round(veil * 100);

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
      <div className={settingRowsClass}>
        <section className="py-3.5">
          <div id="nx-r-scene" className="text-sm font-bold">
            Cảnh nền
          </div>
          <div id="nx-r-scene-desc" className="mt-0.5 mb-3 text-[13px] leading-[1.45] text-muted">
            Mỗi cảnh có bản sáng và tối.
          </div>
          <SceneCards labelledBy="nx-r-scene" value={scene} onChange={chooseScene} />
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

        <SettingRow id="nx-r-lv" title="Chuyển động nền" description={<MotionLevelDescription scene={scene} level={level} />}>
          {/* The same two columns as the sliders above (the slider, then 74px for what it says), with the five steps named under the slider as on Relax; the one in use is in bold
              (each name keeps the room of its bold form, so none of them moves). */}
          <div className="grid w-full grid-cols-[minmax(120px,1fr)_74px] items-center gap-x-2 gap-y-1.5">
            <MotionLevelSlider labelledBy="nx-r-lv" className="w-auto" />
            <SettingValue>
              {level + 1}/{LEVEL_LABELS.length}
            </SettingValue>
            <div aria-hidden="true" className="col-start-1 flex justify-between text-[11px] text-muted">
              {LEVEL_LABELS.map((l, i) => (
                <span key={l} className="inline-grid">
                  <span className="invisible col-start-1 row-start-1 font-bold">{l}</span>
                  <span className={cn("col-start-1 row-start-1", i === level && "font-bold text-ink")}>{l}</span>
                </span>
              ))}
            </div>
          </div>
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
