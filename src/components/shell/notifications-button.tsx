"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { NotificationsPanel } from "@/components/shell/notifications-panel";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { NOTICE_COPY } from "@/config/notifications";
import { useBell } from "@/hooks/use-notices";
import { useIncomingShares } from "@/hooks/use-shares";
import { useNotifications } from "@/stores/notifications-store";

/**
 * Top-bar bell: a round button like the theme toggle next to it (the flame is a readout, so it has no border). A red dot says there is something unread that needs doing
 * something; the panel it opens lists everything, and what was in it counts as read once it is closed.
 */
export function NotificationsButton() {
  const bell = useBell();
  const shares = useIncomingShares();
  const markRead = useNotifications((s) => s.markRead);
  const [open, setOpen] = useState(false);

  // Keeps the bar from shifting when the saved data arrives.
  if (!bell) return <span aria-hidden="true" className="size-11" />;

  const unread = bell.unreadAll + shares.length;
  const label = unread > 0 ? `${NOTICE_COPY.button}, ${unread} chưa đọc` : NOTICE_COPY.button;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        // Looking at the panel is reading it: the dot goes out when it closes, not while it is being read.
        if (!next) markRead(bell.notices.map((n) => n.id));
      }}
    >
      <PopoverTrigger
        aria-haspopup="dialog"
        aria-label={label}
        title={NOTICE_COPY.button}
        className="relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6f78]"
      >
        <Icon d={ICONS.bellRing} size={20} />
        {(bell.unreadActions > 0 || shares.length > 0) && (
          <span aria-hidden="true" data-testid="bell-dot" className="absolute top-[7px] right-[8px] size-[10px] rounded-full bg-(--dot-overdue) shadow-[0_0_0_2px_var(--panel-dense)]" />
        )}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(420px,calc(100vw-24px))] max-h-[min(80dvh,680px)] gap-0 overflow-y-auto p-0">
        <NotificationsPanel bell={bell} shares={shares} onLeave={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  );
}
