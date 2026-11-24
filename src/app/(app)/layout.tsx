import { CityScene } from "@/components/scene/city-scene";
import { AppShell } from "@/components/shell/app-shell";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell scene={<CityScene />}>{children}</AppShell>;
}
