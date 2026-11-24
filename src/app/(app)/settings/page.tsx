import { ComingSoon } from "@/components/pages/coming-soon";
import { pageMetadata } from "@/lib/page-metadata";

export const metadata = pageMetadata("settings");

export default function SettingsPage() {
  return <ComingSoon page="settings" />;
}
