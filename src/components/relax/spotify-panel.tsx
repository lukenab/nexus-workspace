"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { ICONS } from "@/config/icons";
import { MUSIC_ICONS, MUSIC_MESSAGES } from "@/config/music";
import { TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { useSecond } from "@/hooks/use-second";
import { getMusicPlayer } from "@/lib/music";
import { currentPositionMs, type MusicCover } from "@/lib/music/player";
import { cn } from "@/lib/utils";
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
  const autoPause = useMusic((s) => s.autoPause);
  const { togglePlay, next, previous, setVolume, setAutoPause } = useMusic.getState();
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

      <PlaylistPicker />
      <TrackList />

      <Switch checked={autoPause} onCheckedChange={setAutoPause} className="w-full justify-between gap-3.5">
        <span className="flex flex-col gap-0.5">
          <span className="text-sm font-bold">Tạm dừng nhạc khi nghỉ</span>
          <span className="text-[13px] text-muted">Phát lại khi vào phiên tập trung kế tiếp</span>
        </span>
      </Switch>
    </>
  );
}

/** Playlist selector: one compact menu instead of a wrapping row of chips. */
function PlaylistPicker() {
  const playlists = useMusic((s) => s.player.playlists);
  const playlistId = useMusic((s) => s.player.playlistId);
  const playPlaylist = useMusic((s) => s.playPlaylist);
  const current = playlists.find((p) => p.id === playlistId);

  if (playlists.length === 0) return <p className="m-0 text-[13px] text-muted">Chưa có playlist nào trong thư viện.</p>;

  return (
    <div className="flex flex-col gap-1.5">
      <span id="nx-sp-pl" className="text-[13px] font-bold text-muted">
        Playlist
      </span>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-labelledby="nx-sp-pl nx-sp-pl-cur"
          className="flex min-h-10 w-full items-center justify-between gap-2 rounded-xl border border-card-line bg-card px-3 text-left text-sm font-semibold text-ink hover:bg-hover"
        >
          <span id="nx-sp-pl-cur" className="truncate">
            {current?.name ?? "Chọn playlist"}
          </span>
          <Icon d={MUSIC_ICONS.chevron} size={16} strokeWidth={2} className="shrink-0 text-muted" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="nx-scroll max-h-64 w-(--anchor-width) overflow-y-auto">
          {playlists.map((p) => (
            <DropdownMenuItem
              key={p.id}
              data-current={p.id === playlistId}
              onClick={() => void playPlaylist(p.id)}
              className="justify-between gap-2 data-[current=true]:bg-track"
            >
              <span className="truncate">{p.name}</span>
              {p.id === playlistId && <Icon d={ICONS.check} size={16} strokeWidth={2.2} className="shrink-0 text-live" />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/** Collapsible track list of the selected playlist; click a row to play from that track. */
function TrackList() {
  const playlistId = useMusic((s) => s.player.playlistId);
  const { queue, queueFor, queueLoading, queueError, trackId } = useMusic((s) => s.player);
  const loadQueue = useMusic((s) => s.loadQueue);
  const playTrack = useMusic((s) => s.playTrack);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (open && playlistId) void loadQueue(playlistId);
  }, [open, playlistId, loadQueue]);

  if (!playlistId) return null;
  const ready = queueFor === playlistId;
  const count = open && ready && !queueError && queue.length > 0 ? ` (${queue.length})` : "";

  return (
    <div className="flex flex-col gap-1.5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="nx-sp-tracks"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-9 items-center justify-between gap-2 border-0 bg-transparent px-0 text-left text-[13px] font-bold text-muted hover:text-ink"
      >
        <span>Danh sách bài{count}</span>
        <Icon
          d={MUSIC_ICONS.chevron}
          size={16}
          strokeWidth={2}
          className={cn("shrink-0 transition-transform motion-reduce:transition-none", open && "rotate-180")}
        />
      </button>
      {open && (
        <div id="nx-sp-tracks" className="flex flex-col">
          {!ready || queueLoading ? (
            <p role="status" className="m-0 py-2 text-[13px] text-muted">
              Đang tải danh sách bài…
            </p>
          ) : queueError ? (
            <p className="m-0 py-2 text-[13px] leading-normal text-muted">{queueError}</p>
          ) : queue.length === 0 ? (
            <p className="m-0 py-2 text-[13px] text-muted">Playlist này chưa có bài nào.</p>
          ) : (
            <ul aria-label="Danh sách bài" className="nx-scroll m-0 flex max-h-52 list-none flex-col gap-0.5 overflow-y-auto p-0">
              {queue.map((t, i) => {
                const current = t.id === trackId;
                return (
                  <li key={`${t.id}-${i}`}>
                    <button
                      type="button"
                      aria-current={current ? "true" : undefined}
                      onClick={() => void playTrack(playlistId, t.id)}
                      className="flex min-h-11 w-full items-center gap-2.5 rounded-[10px] border-0 bg-transparent px-2 text-left text-ink hover:bg-hover aria-[current=true]:bg-track"
                    >
                      <span aria-hidden="true" className="w-5 shrink-0 text-center text-xs text-muted tabular-nums">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-auto">
                        <span className={cn("block truncate text-sm", current ? "font-extrabold" : "font-semibold")}>{t.title}</span>
                        <span className="block truncate text-xs text-muted">{t.artist}</span>
                      </span>
                      <span className="shrink-0 text-xs text-muted tabular-nums">{mmss(t.durationMs)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
