# Focus music

Relax → **Âm nhạc** → **Nhạc tập trung** lets a person pick one track that plays while a Pomodoro focus phase runs. It replaces the four "ambient sound" sliders of the preview, which never played anything.

## How it behaves

- The track starts when the person starts the Pomodoro (the click that starts it is what lets the browser play), pauses at a break and when the Pomodoro is paused or reset, and plays again in the next focus phase (after the chime).
- **Tự phát khi bắt đầu Pomodoro** switches that off: the music then never starts by itself (there is no separate play button; the Pomodoro is what starts it).
- Nothing plays until a track is chosen. The choice, the switch and the volume are kept in the browser (`nexus-focus-music`).
- The source can also be **Spotify** (listed only while the person is connected to it, and allowed to use it): the Pomodoro then starts and stops the Spotify player, using whatever is chosen on the Spotify tab.

## Adding tracks

The tracks are files of this site, so there is nothing to host elsewhere.

1. Put the file in `public/music/` (mp3 or ogg, a few MB; use music you are free to use, for example CC0 or your own).
2. Add a line to `FOCUS_TRACKS` in `src/config/focus-music.ts`:

   ```ts
   { id: "mua-dem", title: "Mưa đêm", artist: "Tên nghệ sĩ", src: "/music/mua-dem.mp3" },
   ```

3. `npm test` checks that every `src` exists and every `id` is unique.

The file loops, so a track of two to three minutes is fine. While the list is empty, the tab says so and offers only Spotify (when connected).
