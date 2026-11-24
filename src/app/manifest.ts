import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nexus",
    short_name: "Nexus",
    description: "Quản lý lịch trình cá nhân, nhắc việc, thói quen và góc thư giãn.",
    lang: "vi",
    start_url: "/today",
    display: "standalone",
    background_color: "#cfe0dc",
    theme_color: "#1f6f78",
    icons: [{ src: "/icon-app.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
