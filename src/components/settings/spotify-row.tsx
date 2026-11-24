"use client";

import { useEffect, useState } from "react";
import { SettingRow } from "@/components/settings/setting-row";
import { Button } from "@/components/ui/button";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { getMusicPlayer } from "@/lib/music";
import { useMusic } from "@/stores/music-store";
import { useUi } from "@/stores/ui-store";

/** Spotify connection in Settings. Disconnecting needs a second click, so it cannot happen by accident. */
export function SpotifyRow() {
  const hydrated = usePersistedHydrated();
  const status = useMusic((s) => s.player.status);
  const disconnect = useMusic((s) => s.disconnect);
  const notify = useUi((s) => s.notify);
  const [confirming, setConfirming] = useState(false);

  // An unconfirmed prompt expires on its own.
  useEffect(() => {
    if (!confirming) return;
    const t = window.setTimeout(() => setConfirming(false), 6000);
    return () => window.clearTimeout(t);
  }, [confirming]);

  if (!hydrated) return null;

  const connected = status === "ready" || status === "error";
  const preview = getMusicPlayer().kind === "mock";

  return (
    <SettingRow
      id="nx-r-sp"
      title="Spotify"
      description={
        connected
          ? preview
            ? "Đang dùng bản xem trước (mô phỏng, không phát nhạc thật)."
            : "Đã kết nối. Ngắt kết nối sẽ xóa phiên Spotify khỏi trình duyệt này."
          : "Chưa kết nối. Kết nối ở Relax → Âm nhạc → Spotify."
      }
    >
      {connected &&
        (confirming ? (
          <>
            <Button aria-describedby="nx-r-sp-desc" onClick={() => setConfirming(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              aria-describedby="nx-r-sp-desc"
              onClick={() => {
                setConfirming(false);
                void disconnect().then(() => notify("Đã ngắt kết nối Spotify."));
              }}
            >
              Xác nhận ngắt
            </Button>
          </>
        ) : (
          <Button aria-describedby="nx-r-sp-desc" onClick={() => setConfirming(true)}>
            Ngắt kết nối
          </Button>
        ))}
    </SettingRow>
  );
}
