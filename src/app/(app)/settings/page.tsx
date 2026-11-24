import { SettingsPanel } from "@/components/settings/settings-panel";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("settings");

export default function SettingsPage() {
  return <SettingsPanel />;
}
