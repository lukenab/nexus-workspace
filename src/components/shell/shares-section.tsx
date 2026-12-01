"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { SHARE_COPY, SHARE_ICONS } from "@/config/shares";
import { ApiClientError } from "@/lib/api/client";
import { acceptShareRemote, declineShareRemote, type Incoming } from "@/lib/shares-api";
import { useUi } from "@/stores/ui-store";

/**
 * "Được gửi cho bạn": the decks and notes the owner sent to this person, at the top of the bell. "Thêm vào của tôi" makes a copy in their own
 * data (the lists are fetched again and the sync brings it in), "Bỏ qua" turns it down; nobody is told which and nothing is added without a click.
 */
export function SharesSection({ shares, onLeave }: { shares: Incoming[]; onLeave: () => void }) {
  const client = useQueryClient();
  const router = useRouter();
  const notify = useUi((s) => s.notify);
  const refresh = (kind?: "deck" | "note") => {
    void client.invalidateQueries({ queryKey: ["shares"] });
    if (kind) void client.invalidateQueries({ queryKey: [kind === "deck" ? "decks" : "notes"] });
  };
  const accept = useMutation({
    mutationFn: (s: Incoming) => acceptShareRemote(s.id),
    onSuccess: (made, s) => {
      refresh(made.kind);
      notify(SHARE_COPY.accepted(made.kind, s.title), 6000, {
        label: SHARE_COPY.open,
        run: () => {
          onLeave();
          router.push(made.kind === "deck" ? "/learn" : "/note");
        },
      });
    },
    onError: (e) => {
      refresh();
      notify(e instanceof ApiClientError && e.status === 404 ? SHARE_COPY.gone : SHARE_COPY.answerFailed);
    },
  });
  const decline = useMutation({
    mutationFn: (s: Incoming) => declineShareRemote(s.id),
    onSuccess: () => {
      refresh();
      notify(SHARE_COPY.declined);
    },
    onError: (e) => {
      refresh();
      notify(e instanceof ApiClientError && e.status === 404 ? SHARE_COPY.gone : SHARE_COPY.answerFailed);
    },
  });
  if (shares.length === 0) return null;
  const busy = accept.isPending || decline.isPending;

  return (
    <section aria-label={SHARE_COPY.section} className="px-2">
      <h3 className="m-0 px-2.5 pt-2 pb-1 text-xs font-extrabold tracking-[.04em] text-muted uppercase">{SHARE_COPY.section}</h3>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {shares.map((s) => (
          <li key={s.id} className="rounded-[12px] border border-card-line bg-card p-3">
            <div className="flex items-start gap-3">
              <span aria-hidden="true" className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--dot-overdue)_16%,transparent)] text-(--dot-overdue)">
                <Icon d={SHARE_ICONS[s.kind]} size={16} strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] leading-snug font-extrabold break-words">{SHARE_COPY.what(s.kind, s.title, s.itemCount)}</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-muted">{SHARE_COPY.from(s.senderName)}</span>
              </span>
            </div>
            <div className="mt-2.5 flex gap-2">
              <Button variant="primary" size="sm" className="flex-1 px-3" disabled={busy} onClick={() => accept.mutate(s)}>
                {SHARE_COPY.accept}
              </Button>
              <Button size="sm" className="px-3" disabled={busy} onClick={() => decline.mutate(s)}>
                {SHARE_COPY.decline}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
