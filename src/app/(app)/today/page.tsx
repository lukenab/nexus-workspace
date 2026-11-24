import { Icon } from "@/components/icon";
import { LiveDate } from "@/components/live-date";
import { LOGO_PATH } from "@/config/icons";

export default function TodayPage() {
  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <div className="glass flex items-center gap-3 p-6 text-ink">
        <Icon d={LOGO_PATH} size={30} strokeWidth={2} />
        <span className="text-[26px] font-extrabold tracking-[-0.03em]">Nexus</span>
        <LiveDate format="longDate" className="text-sm text-muted" />
      </div>
    </main>
  );
}
