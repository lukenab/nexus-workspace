"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { ICONS, LOGO_PATH } from "@/config/icons";
import { NAV } from "@/config/navigation";
import { useCurrentPage } from "@/hooks/use-current-page";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

/**
 * Glass sidebar. Collapsed layout is pure CSS (`collapsed:` variant reads
 * <html data-sidebar>), so the persisted state applies before hydration.
 */
export function Sidebar() {
  const page = useCurrentPage();
  const scenic = useUi((s) => s.scenic || s.focusView) && page === "relax";
  const collapsed = useUi((s) => s.collapsed) && !scenic;
  const toggleCollapsed = useUi((s) => s.toggleCollapsed);
  const setEdge = useUi((s) => s.setEdge);
  const edge = useUi((s) => s.edge);
  const toggleLabel = collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên";

  return (
    <aside
      onMouseLeave={() => scenic && setEdge(false)}
      inert={scenic && !edge}
      className={cn(
        "nx-ui glass nx-scroll relative z-[3] flex max-h-full max-w-full flex-[1_1_232px] flex-col gap-[18px] overflow-x-hidden overflow-y-auto px-3.5 py-5",
        "collapsed:flex-[0_0_76px]",
        "scenic-hidden:pointer-events-none scenic-hidden:-translate-x-6 scenic-hidden:opacity-0",
        "compact:max-h-none compact:overflow-visible",
      )}
    >
      <div className="flex items-center justify-center gap-2.5 px-1 collapsed:flex-col">
        <Icon d={LOGO_PATH} size={30} strokeWidth={2} className="shrink-0" />
        <span className="flex-auto text-[26px] leading-normal font-extrabold tracking-[-0.03em] collapsed:hidden">
          Nexus
        </span>
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={toggleLabel}
          title={toggleLabel}
          aria-expanded={!collapsed}
          className="grid size-11 shrink-0 place-items-center rounded-nav border-0 bg-transparent p-0 text-ink hover:bg-hover"
        >
          <Icon d={ICONS.panelCollapse} className="collapsed:hidden" />
          <Icon d={ICONS.panelExpand} className="hidden collapsed:block" />
        </button>
      </div>

      <nav aria-label="Điều hướng chính" className="flex flex-col gap-1">
        {NAV.map((item) => {
          const active = item.id === page;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={item.label}
              title={collapsed ? item.label : undefined}
              className={cn(
                "flex min-h-11 w-full items-center gap-3 rounded-nav px-3 text-left text-sm font-semibold text-ink no-underline",
                "hover:bg-hover aria-[current=page]:bg-selected aria-[current=page]:text-selected-ink",
                "collapsed:justify-center collapsed:p-0",
                item.groupStart && "mt-4",
              )}
            >
              <Icon d={item.icon} className="shrink-0" />
              <span className="collapsed:hidden">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-1.5 px-1 collapsed:hidden">
        <label htmlFor="nx-quick-note" className="text-xs font-bold tracking-[.08em] text-muted">
          GHI NHANH
        </label>
        <textarea
          id="nx-quick-note"
          rows={4}
          placeholder="Đang nghĩ gì? Gõ ở đây…"
          className="w-full resize-y rounded-nav border border-card-line bg-card px-3 py-2.5 text-sm text-ink"
        />
      </div>
    </aside>
  );
}
