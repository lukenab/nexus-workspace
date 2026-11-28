"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, type CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { MusicPicker } from "@/components/relax/music-picker";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { MUSIC_ICONS, MUSIC_MESSAGES } from "@/config/music";
import { TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { apiFetch } from "@/lib/api/client";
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

  const preview = hydrated ? getMusicPlayer().kind === "mock" : true;
  // Whether the owner opened Spotify for this person (only asked when Spotify is set up on the server and they are not connected yet).
  const access = useQuery({
    queryKey: ["spotify-access"],
    queryFn: () => apiFetch<{ allowed: boolean }>("/api/spotify/access"),
    enabled: hydrated && !preview && (state.status === "disconnected" || state.status === "connecting"),
    staleTime: 60_000,
    retry: false,
  });

  if (!hydrated) return null;

  if (state.status === "disconnected" || state.status === "connecting") {
    // Not opened for this person by the owner: the same screen, with the button locked and the reason under it.
    const locked = !preview && access.data?.allowed === false;
    return (
      <>
        <p className="m-0 text-sm leading-normal text-muted">
          Kết nối tài khoản Spotify để phát playlist yêu thích của bạn ngay trong Nexus.
        </p>
        <Button
          onClick={() => void connect()}
          disabled={locked || state.status === "connecting"}
          aria-describedby={locked ? "nx-sp-locked" : undefined}
          className="self-start border-0 bg-spotify px-5 font-extrabold text-spotify-ink hover:bg-spotify hover:brightness-105"
        >
          <Icon d={locked ? MUSIC_ICONS.lock : MUSIC_ICONS.note} size={18} strokeWidth={2} />
          {state.status === "connecting" ? "Đang kết nối…" : "Kết nối Spotify"}
        </Button>
        {locked && (
          <p id="nx-sp-locked" role="status" className="m-0 text-[13px] leading-normal text-muted">
            {MUSIC_MESSAGES.notAllowedHint}
          </p>
        )}
        {preview && <p className="m-0 text-xs text-muted">Bản xem trước chỉ mô phỏng, chưa phát nhạc thật.</p>}
      </>
    );
  }

  if (state.status === "error") {
    return (
      <>
        <p role="alert" className="m-0 text-sm font-semibold text-danger">
          {state.error}
        </p>
        <Button onClick={() => void connect()} className="self-start">
          Kết nối lại
        </Button>
      </>
    );
  }

  return <ConnectedPlayer />;
}

function ConnectedPlayer() {
  const state = useMusic((s) => s.player);
  const volume = useMusic((s) => s.volume);
  const { togglePlay, next, previous, setVolume } = useMusic.getState();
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

      <MusicPicker />
    </>
  );
}
