import { SCENE_LABELS, SCENE_NAMES, sceneThumb } from "@/config/scenes";
import { cn } from "@/lib/utils";
import type { ResolvedTheme, SceneName } from "@/types/nexus";

/**
 * The picture at the top of Giao diện: the real scene (its day or its night, as the theme is now) seen the way the page will have it — with the veil (`Độ đục lớp phủ`) over it and
 * the blur (`Độ nhòe nền`, at 1/3 scale) — so the two sliders below can be judged by eye. `scene` is the one chosen, or the one a card is being pointed at. Both scenes' pictures
 * are stacked and the one in use fades in, so pointing from card to card is a soft change.
 */
export function ScenePreview({ scene, chosen, theme }: { scene: SceneName; chosen: SceneName; theme: ResolvedTheme }) {
  return (
    <div aria-hidden="true" data-scene={scene} className="nx-preview relative mb-1.5 h-[150px] overflow-hidden rounded-card bg-(image:--preview-sky)">
      <div className="absolute inset-[-6px] blur-[calc(var(--scene-blur)/3)]">
        {SCENE_NAMES.map((name) => (
          // eslint-disable-next-line @next/next/no-img-element -- a small static picture made from the scene itself (scripts/scene-thumbs.mjs)
          <img
            key={name}
            src={sceneThumb(name, theme === "dark")}
            alt=""
            width={640}
            height={360}
            decoding="async"
            draggable={false}
            className={cn("absolute inset-0 size-full object-cover transition-opacity duration-300 motion-reduce:transition-none", name === scene ? "opacity-100" : "opacity-0")}
          />
        ))}
      </div>
      <div className="nx-veil absolute inset-0" />
      <span className="absolute top-2.5 left-3 rounded-[10px] bg-panel px-2.5 py-[3px] text-xs font-bold text-ink">
        {scene === chosen ? "Xem trước" : `Xem thử: ${SCENE_LABELS[scene]}`}
      </span>
    </div>
  );
}
