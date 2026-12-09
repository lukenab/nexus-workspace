import type { SceneName } from "@/types/nexus";

/** Miniature scene that follows the scene chosen, the theme, veil and blur (blur shown at 1/3 scale). The colours are in tokens.css (Sài Gòn) and styles/scene-switch.css (Hồ Gươm). */
export function ScenePreview({ scene }: { scene: SceneName }) {
  return (
    <div aria-hidden="true" data-scene={scene} className="nx-preview relative mb-1.5 h-[120px] overflow-hidden rounded-card bg-(image:--preview-sky)">
      <div className="absolute inset-0 blur-[calc(var(--scene-blur)/3)]">
        <span className="absolute top-5 right-[12%] size-[26px] rounded-full bg-(--preview-orb)" />
        <span className="absolute bottom-3.5 left-[14%] h-[72px] w-4 bg-(--preview-city)" />
        <span className="absolute bottom-3.5 left-[20%] h-[46px] w-[26px] bg-(--preview-city)" />
        <span className="absolute bottom-3.5 left-[31%] h-[84px] w-3.5 bg-(--preview-city)" />
        <span className="absolute bottom-3.5 left-[38%] h-[38px] w-[30px] bg-(--preview-city)" />
        <span className="absolute bottom-3.5 left-[52%] h-[60px] w-[18px] bg-(--preview-city)" />
        <span className="absolute inset-x-0 bottom-0 h-3.5 bg-(--preview-water)" />
      </div>
      <div className="nx-veil absolute inset-0" />
      <span className="absolute top-2.5 left-3 rounded-[10px] bg-panel px-2.5 py-[3px] text-xs font-bold text-ink">
        Xem trước
      </span>
    </div>
  );
}
