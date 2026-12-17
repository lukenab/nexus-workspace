/** What each scene's picture in Cài đặt is made from: its drawing and its stylesheet (scripts/scene-thumbs.mjs makes the pictures and writes a fingerprint of these files). */
export const SCENE_SOURCES = {
  saigon: ["src/assets/scene/city-scene.svg", "src/styles/city-scene.css"],
  // the picture of the new scene is also made with the rules both Sài Gòn scenes share (the box, day and night: city-scene.css)
  "saigon-tidy": ["src/assets/scene/saigon-tidy-scene.svg", "src/styles/city-scene.css", "src/styles/saigon-tidy-scene.css"],
  hoguom: ["src/assets/scene/hoguom-scene.svg", "src/styles/hoguom-scene.css"],
} as const;
