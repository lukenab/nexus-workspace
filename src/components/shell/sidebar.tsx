"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icon } from "@/components/icon";
import { FeedbackBox } from "@/components/shell/feedback-box";
import { ICONS, LOGO_PATH } from "@/config/icons";
import { NAV } from "@/config/navigation";
import { canScenic } from "@/config/scenic";
import { useCurrentPage } from "@/hooks/use-current-page";
import { useIsOwner } from "@/hooks/use-is-owner";
import { excludeThisBrowser } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

/**
 * Glass sidebar. Collapsed layout is pure CSS (`collapsed:` variant reads
 * <html data-sidebar>), so the persisted state applies before hydration.
 */
export function Sidebar() {
  const page = useCurrentPage();
  const isOwner = useIsOwner();
  // The owner's own visits are not visitors: once the owner is known to be signed in here, this browser is left out of the page view counts.
  useEffect(() => {
    if (isOwner) excludeThisBrowser();
  }, [isOwner]);
  const scenic = useUi((s) => s.scenic || s.focusView) && canScenic(page);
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
        // The width animation comes from .nx-ui (globals.css); the main column follows because it takes the rest.
        "scenic-hidden:pointer-events-none scenic-hidden:-translate-x-6 scenic-hidden:opacity-0",
        "compact:max-h-none compact:overflow-visible",
        // On a phone the navigation is the bar at the bottom (mobile-nav.tsx).
        "compact:hidden",
      )}
    >
      <div className="flex items-center justify-center gap-2.5 px-1 collapsed:flex-col">
        <Icon d={LOGO_PATH} size={30} strokeWidth={2} className="shrink-0" />
        <span className="max-w-[140px] flex-auto overflow-hidden text-[26px] leading-normal font-extrabold tracking-[-0.03em] whitespace-nowrap transition-[max-width,opacity] duration-300 ease-out motion-reduce:transition-none collapsed:max-w-0 collapsed:opacity-0">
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
        {NAV.filter((item) => !item.ownerOnly || isOwner).map((item) => {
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
                // The icon sits at the same x in both states (12px padding inside a 48px column), so only the label and gap animate.
                "transition-[gap] duration-300 ease-out motion-reduce:transition-none collapsed:gap-0",
                item.groupStart && "mt-4",
              )}
            >
              <Icon d={item.icon} className="shrink-0" />
              <span className="max-w-[160px] overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-300 ease-out motion-reduce:transition-none collapsed:max-w-0 collapsed:opacity-0">
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Fades and folds away (invisible = out of the tab order once the fade ends). */}
      <div className="mt-auto flex max-h-[220px] flex-col gap-1.5 px-1 transition-[max-height,opacity,visibility] duration-300 ease-out motion-reduce:transition-none collapsed:invisible collapsed:max-h-0 collapsed:overflow-hidden collapsed:opacity-0">
        <FeedbackBox />
      </div>
    </aside>
  );
}
