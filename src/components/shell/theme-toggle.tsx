"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { ICONS } from "@/config/icons";
import { useResolvedTheme } from "@/hooks/use-resolved-theme";
import { withTransition } from "@/lib/scene-transition";
import { useSettings } from "@/stores/settings-store";

/** Moon while light, sun while dark. Icon swaps via CSS so it is right before hydration. */
export function ThemeToggle() {
  const theme = useResolvedTheme();
  const setSetting = useSettings((s) => s.set);
  const label = theme === "dark" ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối";

  return (
    <Button
      variant="icon"
      aria-label={label}
      title={label}
      onClick={() => withTransition(() => setSetting("themeMode", theme === "dark" ? "light" : "dark"))}
    >
      <Icon d={ICONS.moon} className="dark:hidden" />
      <Icon d={ICONS.sun} className="hidden dark:block" />
    </Button>
  );
}
