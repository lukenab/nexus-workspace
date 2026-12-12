/**
 * When the level of motion goes down, what stops must go back to where it started, not stay where it was caught: "Tĩnh" is the scene as it was drawn (the picture of the scene in Cài đặt),
 * and "Nhẹ" has the boats that only sail from a higher level back at their first place. The levels only pause animations (styles/city-scene.css, hoguom-scene.css: `animation-play-state: paused`),
 * so this puts every animation of `root` that is paused after the change at its time 0 (for an animation with a negative delay that is the place the scene had when it was loaded). The animations
 * that go on are not touched, and an animation that is paused only to wait (a hidden tab) is not rewound because this is only called when the level changes.
 */
export function rewindPaused(root: Pick<Element, "getAnimations">): number {
  let rewound = 0;
  for (const animation of root.getAnimations({ subtree: true })) {
    const target = (animation.effect as KeyframeEffect | null)?.target;
    if (!target || getComputedStyle(target).animationPlayState !== "paused") continue;
    animation.currentTime = 0;
    rewound++;
  }
  return rewound;
}
