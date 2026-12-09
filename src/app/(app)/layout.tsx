import { Suspense } from "react";
import { SceneFallback, SceneSlot } from "@/components/scene/city-scene";
import { AppShell } from "@/components/shell/app-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  // The scene is the one the person chose (a cookie, so it is read at request time): the static shell holds the sky until it arrives.
  return (
    <AppShell
      scene={
        <Suspense fallback={<SceneFallback />}>
          <SceneSlot />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
