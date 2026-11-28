"use client";

import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { FOCUS_MUSIC_COPY, FOCUS_SPOTIFY, FOCUS_TRACKS } from "@/config/focus-music";
import { MUSIC_ICONS } from "@/config/music";
import { TIMER_ICONS } from "@/config/pomodoro";
import { usePersistedHydrated } from "@/hooks/use-hydrated";
import { trackOf, useFocusMusic } from "@/stores/focus-music-store";
import { useMusic } from "@/stores/music-store";
import { useUi } from "@/stores/ui-store";

const OPTION = "flex-col items-start gap-0 px-3.5 py-2 text-left";

/** "Nhạc tập trung" tab: the track played when a Pomodoro focus phase starts (a file of the site, or Spotify when connected). */
export function FocusMusicPanel() {
  const hydrated = usePersistedHydrated();
  const source = useFocusMusic((s) => s.source);
  const autoPlay = useFocusMusic((s) => s.autoPlay);
  const volume = useFocusMusic((s) => s.volume);
  const playing = useFocusMusic((s) => s.playing);
  const { setSource, setAutoPlay, setVolume, toggle } = useFocusMusic.getState();
  const spotifyReady = useMusic((s) => s.player.status === "ready");
  const spotifyPlaying = useMusic((s) => s.player.playing);
  const notify = useUi((s) => s.notify);
  if (!hydrated) return null;

  // a saved choice that is gone (a track taken out, Spotify not connected any more) counts as nothing chosen
  const chosen = source === FOCUS_SPOTIFY ? (spotifyReady ? FOCUS_SPOTIFY : null) : trackOf(source) ? source : null;
  const nothing = FOCUS_TRACKS.length === 0 && !spotifyReady;
  const isPlaying = chosen === FOCUS_SPOTIFY ? spotifyPlaying : playing;

  if (nothing) {
    return (
      <>
        <p className="m-0 text-sm leading-normal text-muted">{FOCUS_MUSIC_COPY.intro}</p>
        <p className="m-0 text-sm font-semibold">{FOCUS_MUSIC_COPY.none}</p>
        <p className="m-0 text-xs text-muted">{FOCUS_MUSIC_COPY.noneHint}</p>
      </>
    );
  }

  return (
    <>
      <p className="m-0 text-sm leading-normal text-muted">{FOCUS_MUSIC_COPY.intro}</p>

      <div role="group" aria-label={FOCUS_MUSIC_COPY.tracks} className="flex flex-col gap-1.5">
        {FOCUS_TRACKS.map((t) => (
          <Button key={t.id} variant="segment" aria-pressed={chosen === t.id} onClick={() => setSource(t.id)} className={OPTION}>
            <span className="text-sm font-bold">{t.title}</span>
            {t.artist && <span className="text-xs font-normal opacity-75">{t.artist}</span>}
          </Button>
        ))}
        {spotifyReady && (
          <Button variant="segment" aria-pressed={chosen === FOCUS_SPOTIFY} onClick={() => setSource(FOCUS_SPOTIFY)} className={OPTION}>
            <span className="text-sm font-bold">{FOCUS_MUSIC_COPY.spotify}</span>
            <span className="text-xs font-normal opacity-75">{FOCUS_MUSIC_COPY.spotifyHint}</span>
          </Button>
        )}
      </div>

      <Switch checked={autoPlay} onCheckedChange={setAutoPlay} className="gap-3">
        <span className="min-w-0 flex-auto text-sm font-semibold">{FOCUS_MUSIC_COPY.auto}</span>
      </Switch>

      {chosen && chosen !== FOCUS_SPOTIFY && (
        <div className="flex items-center gap-2.5">
          <Icon d={MUSIC_ICONS.volume} size={18} className="shrink-0 text-muted" />
          <Slider value={volume} onValueChange={setVolume} min={0} max={100} step={5} aria-label={FOCUS_MUSIC_COPY.volume} className="min-w-0 flex-auto" />
        </div>
      )}

      {chosen && (
        <Button
          onClick={async () => {
            if (!(await toggle())) notify(FOCUS_MUSIC_COPY.blocked);
          }}
          className="self-start gap-2 px-4"
        >
          <Icon d={isPlaying ? TIMER_ICONS.pause : TIMER_ICONS.play} size={16} strokeWidth={2} />
          {isPlaying ? FOCUS_MUSIC_COPY.stop : FOCUS_MUSIC_COPY.preview}
        </Button>
      )}
    </>
  );
}
