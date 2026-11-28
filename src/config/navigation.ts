import type { NavItem, PageId } from "@/types/nexus";

export const NAV: NavItem[] = [
  { id: "today", href: "/today", label: "Hôm nay", icon: "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4M12 8a4 4 0 100 8 4 4 0 000-8z" },
  { id: "plan", href: "/plan", label: "Kế hoạch", icon: "M8 3v3M16 3v3M4 8h16M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM9 14l2 2 4-4" },
  { id: "note", href: "/note", label: "Ghi chú", icon: "M6 3h9l4 4v13a1 1 0 01-1 1H6a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M8 13h8M8 17h5" },
  { id: "habit", href: "/habit", label: "Thói quen", icon: "M12 3c1 3 4 4.5 4 8.5a4 4 0 11-8 0c0-1.7.7-2.8 1.5-3.8.3 1.2 1 1.8 1.7 2C11.2 8 11 5.5 12 3z" },
  { id: "learn", href: "/learn", label: "Học tập", icon: "M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2V5zM4 19a2 2 0 012-2h13" },
  { id: "review", href: "/review", label: "Nhìn lại", icon: "M3 3v18h18M18 17V9M13 17V5M8 17v-3" },
  { id: "relax", href: "/relax", label: "Relax", icon: "M12 21v-5M12 3l5 7h-3l4 6H6l4-6H7l5-7z" },
  { id: "archive", href: "/archive", label: "Lưu trữ", icon: "M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4", groupStart: true },
  { id: "settings", href: "/settings", label: "Cài đặt", icon: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6" },
  { id: "admin", href: "/admin", label: "Người dùng", icon: "M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3zM9 12l2 2 4-4", ownerOnly: true },
  { id: "feedback", href: "/feedback", label: "Góp ý", icon: "M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z", ownerOnly: true },
];

export const NAV_BY_ID = Object.fromEntries(NAV.map((n) => [n.id, n])) as Record<PageId, NavItem>;

export const DEFAULT_PAGE: PageId = "today";

/** Maps a pathname like "/relax" to its page id (falls back to the default page). */
export function pageFromPath(pathname: string | null): PageId {
  const seg = pathname?.split("/")[1] ?? "";
  return seg in NAV_BY_ID ? (seg as PageId) : DEFAULT_PAGE;
}
