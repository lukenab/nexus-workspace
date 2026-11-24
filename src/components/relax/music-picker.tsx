"use client";

import { useEffect, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MUSIC_ICONS } from "@/config/music";
import { TIMER_ICONS } from "@/config/pomodoro";
import { cn } from "@/lib/utils";
import { useMusic } from "@/stores/music-store";

const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Case- and accent-insensitive text for the search box ("Đèn" matches "den"). */
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d");

/** ArrowUp/Down/Home/End move between the buttons of a list. */
function onListKeys(e: KeyboardEvent<HTMLElement>) {
  const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
  if (!keys.includes(e.key)) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
  const i = items.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : i + (e.key === "ArrowDown" ? 1 : -1);
  items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
}

/** Playlist cover: image from Spotify, or a neutral tile with a note (preview playlists). */
function Cover({ url, className }: { url?: string; className?: string }) {
  // The URL is data from Spotify, so it goes through style.
  const style: CSSProperties | undefined = url ? { backgroundImage: `url(${url})`, backgroundSize: "cover" } : undefined;
  return (
    <span aria-hidden="true" style={style} className={cn("grid shrink-0 place-items-center rounded-lg bg-track text-muted", className)}>
      {!url && <Icon d={MUSIC_ICONS.note} size={18} strokeWidth={1.8} />}
    </span>
  );
}

/**
 * "Chọn nhạc": button in the player that opens a large dialog with playlists (left) and the
 * tracks of the selected playlist (right). Picking a track or "Phát tất cả" plays it and closes.
 */
export function MusicPicker() {
  const playlists = useMusic((s) => s.player.playlists);
  const playingId = useMusic((s) => s.player.playlistId);
  const [open, setOpen] = useState(false);
  const current = playlists.find((p) => p.id === playingId);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-12 w-full items-center gap-3 rounded-xl border border-card-line bg-card px-3 text-left text-ink hover:bg-hover"
      >
        <Cover url={current?.cover} className="size-8" />
        <span className="min-w-0 flex-auto">
          <span className="block text-sm font-bold">Chọn nhạc</span>
          <span className="block truncate text-xs text-muted">{current?.name ?? "Chưa chọn playlist"}</span>
        </span>
        <Icon d={MUSIC_ICONS.library} size={18} strokeWidth={2} className="shrink-0 text-muted" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        {open && <PickerContent onClose={() => setOpen(false)} />}
      </Dialog>
    </>
  );
}

function PickerContent({ onClose }: { onClose: () => void }) {
  const state = useMusic((s) => s.player);
  const { playPlaylist, loadQueue, loadMoreQueue, playTrack } = useMusic.getState();
  const { playlists, playlistId: playingId, trackId, queue, queueFor, queueLoading, queueLoadingMore, queueTotal, queueError } = state;

  const [browseId, setBrowseId] = useState<string | null>(playingId ?? playlists[0]?.id ?? null);
  const [mobileTracks, setMobileTracks] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (browseId) void loadQueue(browseId);
  }, [browseId, loadQueue]);

  const q = norm(query.trim());
  const shownPlaylists = useMemo(() => (q ? playlists.filter((p) => norm(p.name).includes(q)) : playlists), [playlists, q]);
  const browsing = playlists.find((p) => p.id === browseId);
  const ready = queueFor === browseId;
  const shownTracks = useMemo(
    () => (q ? queue.filter((t) => norm(t.title).includes(q) || norm(t.artist).includes(q)) : queue),
    [queue, q],
  );
  const more = ready && queueTotal !== null && queue.length < queueTotal;
  const total = (ready ? queueTotal : null) ?? browsing?.total;

  const pick = (id: string) => {
    setBrowseId(id);
    setMobileTracks(true);
  };

  return (
    <DialogContent className="h-[min(680px,calc(100dvh-48px))] w-[min(920px,calc(100%-32px))] overflow-hidden">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pt-4 pb-3">
        <DialogTitle className="m-0 text-xl font-extrabold">Chọn nhạc</DialogTitle>
        <div className="relative min-w-[200px] flex-[1_1_240px]">
          <Icon d={MUSIC_ICONS.search} size={16} strokeWidth={2} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            type="search"
            aria-label="Tìm playlist hoặc bài hát"
            placeholder="Tìm playlist hoặc bài…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-11 w-full rounded-xl border border-card-line bg-card pr-3 pl-9 text-sm text-ink"
          />
        </div>
        <DialogCloseButton className="ml-auto size-11" />
      </div>

      <div className="grid min-h-0 flex-1 border-t border-card-line md:grid-cols-[272px_minmax(0,1fr)]">
        {/* Playlists */}
        <nav
          aria-label="Playlist của bạn"
          onKeyDown={onListKeys}
          className={cn("nx-scroll min-h-0 overflow-y-auto border-card-line p-2 md:border-r", mobileTracks && "max-md:hidden")}
        >
          {shownPlaylists.length === 0 && (
            <p className="m-0 px-2 py-3 text-[13px] text-muted">
              {playlists.length === 0 ? "Chưa có playlist nào trong thư viện." : "Không có playlist khớp."}
            </p>
          )}
          {shownPlaylists.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-current={p.id === browseId ? "true" : undefined}
              onClick={() => pick(p.id)}
              className="flex min-h-14 w-full items-center gap-3 rounded-xl border-0 bg-transparent px-2 text-left text-ink hover:bg-hover aria-[current=true]:bg-track"
            >
              <Cover url={p.cover} className="size-10" />
              <span className="min-w-0 flex-auto">
                <span className={cn("block truncate text-sm", p.id === browseId ? "font-extrabold" : "font-semibold")}>{p.name}</span>
                <span className="block truncate text-xs text-muted">
                  {p.id === playingId && <span className="font-bold text-live">Đang phát</span>}
                  {p.id === playingId && p.total !== undefined && " · "}
                  {p.total !== undefined && `${p.total} bài`}
                </span>
              </span>
            </button>
          ))}
        </nav>

        {/* Tracks */}
        <section aria-label="Bài hát" className={cn("flex min-h-0 min-w-0 flex-col", !mobileTracks && "max-md:hidden")}>
          {browsing ? (
            <>
              <div className="flex items-center gap-3 px-4 pt-3 pb-2">
                <button
                  type="button"
                  aria-label="Quay lại danh sách playlist"
                  onClick={() => setMobileTracks(false)}
                  className="grid size-11 shrink-0 place-items-center rounded-full border-0 bg-card p-0 text-ink hover:bg-track md:hidden"
                >
                  <Icon d={MUSIC_ICONS.back} size={18} strokeWidth={2} />
                </button>
                <Cover url={browsing.cover} className="size-16 rounded-xl" />
                <div className="min-w-0 flex-auto">
                  <h3 className="m-0 truncate text-lg font-extrabold">{browsing.name}</h3>
                  <p className="m-0 text-[13px] text-muted">{total !== undefined && total !== null ? `${total} bài` : " "}</p>
                </div>
                <Button
                  variant="primary"
                  onClick={() => {
                    void playPlaylist(browsing.id);
                    onClose();
                  }}
                  className="shrink-0 px-4"
                >
                  <Icon d={TIMER_ICONS.play} size={16} strokeWidth={2} />
                  Phát tất cả
                </Button>
              </div>

              <div onKeyDown={onListKeys} className="nx-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3">
                {!ready || queueLoading ? (
                  <div role="status" aria-label="Đang tải danh sách bài" className="flex flex-col gap-1.5 px-2 py-2">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span key={i} className="h-11 animate-pulse rounded-[10px] bg-track motion-reduce:animate-none" />
                    ))}
                  </div>
                ) : queueError ? (
                  <p className="m-0 px-2 py-3 text-[13px] leading-normal text-muted">{queueError}</p>
                ) : queue.length === 0 ? (
                  <p className="m-0 px-2 py-3 text-[13px] text-muted">Playlist này chưa có bài nào.</p>
                ) : (
                  <>
                    {q && shownTracks.length === 0 && <p className="m-0 px-2 py-3 text-[13px] text-muted">Không có bài khớp trong {queue.length} bài đã tải.</p>}
                    <ul aria-label={`Bài hát trong ${browsing.name}`} className="m-0 flex list-none flex-col gap-0.5 p-0">
                      {shownTracks.map((t, i) => {
                        const isCurrent = browseId === playingId && t.id === trackId;
                        return (
                          <li key={`${t.id}-${i}`}>
                            <button
                              type="button"
                              aria-current={isCurrent ? "true" : undefined}
                              onClick={() => {
                                void playTrack(browsing.id, t.id);
                                onClose();
                              }}
                              className="flex min-h-12 w-full items-center gap-3 rounded-[10px] border-0 bg-transparent px-2 text-left text-ink hover:bg-hover aria-[current=true]:bg-track"
                            >
                              <span aria-hidden="true" className="grid w-6 shrink-0 place-items-center text-xs text-muted tabular-nums">
                                {isCurrent ? <Icon d={MUSIC_ICONS.bars} size={16} strokeWidth={2.2} className="text-live" /> : i + 1}
                              </span>
                              <span className="min-w-0 flex-auto">
                                <span className={cn("block truncate text-sm", isCurrent ? "font-extrabold" : "font-semibold")}>{t.title}</span>
                                <span className="block truncate text-xs text-muted">{t.artist}</span>
                              </span>
                              <span className="shrink-0 text-xs text-muted tabular-nums">{mmss(t.durationMs)}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    {more && (
                      <div className="flex flex-col items-center gap-1 px-2 pt-2">
                        {q && <p className="m-0 text-xs text-muted">Chỉ lọc trong {queue.length} bài đã tải.</p>}
                        <Button onClick={() => browseId && void loadMoreQueue(browseId)} disabled={queueLoadingMore}>
                          {queueLoadingMore ? "Đang tải…" : `Tải thêm (${queue.length}/${queueTotal})`}
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <p className="m-0 p-4 text-[13px] text-muted">Chọn một playlist ở bên trái.</p>
          )}
        </section>
      </div>
    </DialogContent>
  );
}
