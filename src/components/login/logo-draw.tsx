/** The Nexus "N" in a tile; its stroke draws itself once (CSS, see styles/login.css). */
export function LogoDraw() {
  return (
    <span
      aria-hidden="true"
      className="grid size-[52px] place-items-center rounded-2xl border border-(--lg-tile-line) bg-(--lg-tile)"
    >
      <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path
          className="lg-path"
          pathLength={140}
          d="M6 21V8.5l2.5-2V21M15.5 21V8c0-1.6.7-3 1.5-4.5.8 1.5 1.5 2.9 1.5 4.5v13M8.5 8.5l7 10M3 21h18"
        />
      </svg>
    </span>
  );
}
