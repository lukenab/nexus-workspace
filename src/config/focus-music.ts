/**
 * The music for focus time: tracks that are files of this site (public/music/), chosen on Relax → "Nhạc tập trung" and played
 * while a Pomodoro focus phase runs. To add one: put the file (mp3 or ogg, a few MB, music that may be used freely) in
 * `public/music/` and add a line here. See docs/focus-music.md.
 */
export type FocusTrack = { id: string; title: string; artist?: string; /** Address of the file, starting with /music/. */ src: string };

export const FOCUS_TRACKS: FocusTrack[] = [];

/** The source that is the Spotify player (when the person is connected to it), instead of a file. */
export const FOCUS_SPOTIFY = "spotify";

export const FOCUS_MUSIC_COPY = {
  intro: "Chọn bản nhạc phát khi bạn bắt đầu một phiên tập trung. Nhạc dừng lúc nghỉ và phát lại ở phiên sau.",
  tracks: "Bản nhạc",
  spotify: "Spotify",
  spotifyHint: "Phát nhạc đang chọn ở tab Spotify",
  auto: "Tự phát khi bắt đầu Pomodoro",
  volume: "Âm lượng nhạc tập trung",
  preview: "Nghe thử",
  stop: "Dừng",
  none: "Chưa có bản nhạc nào.",
  noneHint: "Kết nối Spotify ở tab bên cạnh để phát nhạc của bạn.",
  blocked: "Trình duyệt chặn tự phát. Bấm Nghe thử để phát.",
} as const;
