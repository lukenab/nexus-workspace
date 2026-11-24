"use client";

import { useEffect, type CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { MUSIC_ICONS, MUSIC_MESSAGES } from "@/config/music";
import { TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useSecond } from "@/hooks/use-second";
import { getMusicPlayer } from "@/lib/music";
import { currentPositionMs, type MusicCover } from "@/lib/music/player";
import { useMusic } from "@/stores/music-store";

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Cover art is data (gradient for the preview, image URL from Spotify). */
const coverStyle = (c: MusicCover): CSSProperties =>
  c.kind === "image"
    ? { backgroundImage: `url(${c.url})`, backgroundSize: "cover" }
    : { backgroundImage: `linear-gradient(135deg, ${c.from}, ${c.to})` };

/** "Spotify" tab: connect screen, or the Nexus player (SPEC 6.2). */
export function SpotifyPanel() {
  const hydrated = usePersistedHydrated();
  const state = useMusic((s) => s.player);
  const connect = useMusic((s) => s.connect);
  const disconnect = useMusic((s) => s.disconnect);

  if (!hydrated) return null;
  const preview = getMusicPlayer().kind === "mock";

  if (state.status === "disconnected" || state.status === "connecting") {
    return (
      <>
        <p className="m-0 text-sm leading-normal text-muted">
          Kết nối tài khoản Spotify Premium để phát playlist của bạn ngay trong Nexus, kèm tự tạm dừng khi nghỉ Pomodoro.
        </p>
        <Button
          onClick={() => void connect()}
          disabled={state.status === "connecting"}
          className="self-start border-0 bg-spotify px-5 font-extrabold text-spotify-ink hover:bg-spotify hover:brightness-105"
        >
          <Icon d={MUSIC_ICONS.note} size={18} strokeWidth={2} />
          {state.status === "connecting" ? "Đang kết nối…" : "Kết nối Spotify"}
        </Button>
        <p className="m-0 text-xs text-muted">
          {preview ? "Yêu cầu Spotify Premium. Bản xem trước chỉ mô phỏng, chưa phát nhạc thật." : "Yêu cầu Spotify Premium."}
        </p>
      </>
    );
  }

  if (state.status === "error") {
    return (
      <>
        <p role="alert" className="m-0 text-sm font-semibold text-danger">
          {state.error}
        </p>
        {!preview && (
          <Button onClick={() => void connect()} className="self-start">
            Kết nối lại
          </Button>
        )}
        <DisconnectLink onClick={() => void disconnect()} />
      </>
    );
  }

  return <ConnectedPlayer />;
}

function ConnectedPlayer() {
  const state = useMusic((s) => s.player);
  const volume = useMusic((s) => s.volume);
  const autoPause = useMusic((s) => s.autoPause);
  const { togglePlay, next, previous, setVolume, playPlaylist, setAutoPause, disconnect } = useMusic.getState();
  const second = useSecond(state.playing);

  // Let the player roll over to the next track as time passes.
  useEffect(() => {
    if (state.playing) getMusicPlayer().getState();
  }, [state.playing, second]);

  const track = state.track;
  const duration = track?.durationMs ?? 0;
  const pos = currentPositionMs(state, second);
  const pct = duration ? Math.round((pos / duration) * 100) : 0;
  const playlist = state.playlists.find((p) => p.id === state.playlistId);

  return (
    <>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="size-14 shrink-0 rounded-xl bg-track" style={track ? coverStyle(track.cover) : undefined} />
        <div className="min-w-0 flex-auto">
          {track ? (
            <>
              <div className="truncate text-[15px] font-extrabold">{track.title}</div>
              <div className="truncate text-[13px] text-muted">
                {track.artist}
                {playlist && ` · ${playlist.name}`}
              </div>
              <div className="mt-0.5 text-xs font-bold text-live">{state.playing ? "Đang phát trên Nexus" : "Tạm dừng trên Nexus"}</div>
            </>
          ) : (
            <div className="text-[13px] text-muted">{MUSIC_MESSAGES.idle}</div>
          )}
        </div>
      </div>

      <div>
        <div
          role="progressbar"
          aria-label="Tiến độ bài hát"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-1.5 overflow-hidden rounded-[3px] bg-track"
        >
          {/* width is data (playback position) */}
          <div className="h-full rounded-[3px] bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-muted tabular-nums">
          <span>{mmss(pos)}</span>
          <span>{mmss(duration)}</span>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3">
        <button type="button" aria-label="Bài trước" onClick={() => void previous()} className="grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover">
          <Icon d={MUSIC_ICONS.prev} />
        </button>
        <button
          type="button"
          aria-label={state.playing ? "Tạm dừng nhạc" : "Phát nhạc"}
          onClick={() => void togglePlay()}
          className="grid size-[52px] place-items-center rounded-full border-0 bg-accent p-0 text-accent-ink hover:brightness-110"
        >
          <Icon d={state.playing ? TIMER_ICONS.pause : TIMER_ICONS.play} size={22} strokeWidth={2} />
        </button>
        <button type="button" aria-label="Bài tiếp theo" onClick={() => void next()} className="grid size-11 place-items-center rounded-full border-0 bg-transparent p-0 text-ink hover:bg-hover">
          <Icon d={MUSIC_ICONS.next} />
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        <Icon d={MUSIC_ICONS.volume} size={18} className="shrink-0 text-muted" />
        <Slider value={volume} onValueChange={setVolume} min={0} max={100} step={5} aria-label="Âm lượng Spotify" className="min-w-0 flex-auto" />
      </div>

      <span id="nx-sp-pl" className="text-[13px] font-bold text-muted">
        Playlist
      </span>
      <div role="group" aria-labelledby="nx-sp-pl" className="flex flex-wrap gap-1.5">
        {state.playlists.length === 0 && <span className="text-[13px] text-muted">Chưa có playlist nào trong thư viện.</span>}
        {state.playlists.map((p) => (
          <Button
            key={p.id}
            variant="segment"
            aria-pressed={p.id === state.playlistId}
            onClick={() => void playPlaylist(p.id)}
            className="min-h-9 rounded-[18px] px-3 text-[13px]"
          >
            {p.name}
          </Button>
        ))}
      </div>

      <Switch checked={autoPause} onCheckedChange={setAutoPause} className="w-full justify-between gap-3.5">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-bold">Tạm dừng nhạc khi nghỉ</span>
          <span className="text-[13px] text-muted">Phát lại khi vào phiên tập trung kế tiếp</span>
        </span>
      </Switch>

      <DisconnectLink onClick={() => void disconnect()} />
    </>
  );
}

function DisconnectLink({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-9 self-start border-0 bg-transparent px-1 text-[13px] font-semibold text-muted underline hover:text-ink"
    >
      Ngắt kết nối Spotify
    </button>
  );
}
