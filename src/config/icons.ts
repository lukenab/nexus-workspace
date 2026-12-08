/** 24×24 stroke paths used across the UI (from the approved preview). */

/** Logo "Phố chữ N": two towers joined into an N. Stroke 2 at 30px. */
export const LOGO_PATH =
  "M6 21V8.5l2.5-2V21M15.5 21V8c0-1.6.7-3 1.5-4.5.8 1.5 1.5 2.9 1.5 4.5v13M8.5 8.5l7 10M3 21h18";

export const ICONS = {
  panelCollapse: "M4 4h16v16H4zM9 4v16M16 10l-2 2 2 2",
  panelExpand: "M4 4h16v16H4zM9 4v16M13 10l2 2-2 2",
  moon: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41",
  check: "M5 12l5 5 9-10",
  chevron: "M6 9l6 6 6-6",
  chevronUp: "M6 15l6-6 6 6",
  info: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 16v-5M12 8h.01",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
  chevronLeft: "M15 18l-6-6 6-6",
  chevronRight: "M9 18l6-6-6-6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  /** lucide "bell-ring" (the icon library of shadcn/ui). */
  bellRing: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0M4 2C2.8 3.7 2 5.7 2 8M22 8c0-2.3-.8-4.3-2-6",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
} as const;
