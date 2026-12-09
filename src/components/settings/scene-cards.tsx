"use client";

import { useRef, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { SCENE_LABELS, SCENE_NAMES, sceneThumb } from "@/config/scenes";
import { cn } from "@/lib/utils";
import type { SceneName } from "@/types/nexus";

type Props = {
  labelledBy: string;
  value: SceneName;
  onChange: (scene: SceneName) => void;
  /** The scene the pointer or the keyboard is on (null: none): the preview above shows it before it is chosen. */
  onPreview: (scene: SceneName | null) => void;
};

/**
 * "Cảnh nền": one card for each scene, with the real picture of it — the day on one side of a diagonal and the night on the other, so "each scene has a light and a dark version" is seen,
 * not read. One choice of two (radio group: arrows move and choose, Tab goes in and out). Pointing at a card, or putting the focus on it, previews it in the big picture above.
 */
export function SceneCards({ labelledBy, value, onChange, onPreview }: Props) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const move = (e: KeyboardEvent, from: SceneName) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = SCENE_NAMES[(SCENE_NAMES.indexOf(from) + step + SCENE_NAMES.length) % SCENE_NAMES.length];
    onChange(next);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-2 gap-3" onPointerLeave={() => onPreview(null)}>
      {SCENE_NAMES.map((scene) => {
        const on = scene === value;
        return (
          <button
            key={scene}
            ref={(el) => {
              refs.current[scene] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(scene)}
            onKeyDown={(e) => move(e, scene)}
            onPointerEnter={() => onPreview(scene)}
            onFocus={() => onPreview(scene)}
            onBlur={() => onPreview(null)}
            className={cn(
              "group flex min-w-0 cursor-pointer flex-col gap-2 rounded-2xl border-2 bg-card p-2 text-left text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
              on ? "border-selected" : "border-card-line hover:border-muted",
            )}
          >
            <span className="relative block aspect-video overflow-hidden rounded-[10px] bg-track">
              {/* eslint-disable-next-line @next/next/no-img-element -- a small static picture made from the scene itself (scripts/scene-thumbs.mjs); next/image would resize it again for nothing */}
              <img src={sceneThumb(scene, false)} alt="" width={640} height={360} loading="lazy" decoding="async" draggable={false} className="absolute inset-0 size-full object-cover" />
              {/* eslint-disable-next-line @next/next/no-img-element -- same */}
              <img
                src={sceneThumb(scene, true)}
                alt=""
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                draggable={false}
                className="absolute inset-0 size-full object-cover [clip-path:polygon(56%_0,100%_0,100%_100%,44%_100%)]"
              />
              <Icon d={ICONS.sun} size={14} strokeWidth={2.2} className="absolute top-1.5 left-1.5 rounded-full bg-black/35 p-[3px] text-white" />
              <Icon d={ICONS.moon} size={14} strokeWidth={2.2} className="absolute right-1.5 bottom-1.5 rounded-full bg-black/35 p-[3px] text-white" />
            </span>
            <span className="flex min-h-6 items-center justify-between gap-2 px-1 text-sm font-bold">
              {SCENE_LABELS[scene]}
              {on && <Icon d={ICONS.check} size={16} strokeWidth={2.6} className="shrink-0 text-accent" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
