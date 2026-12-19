"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { MenuSelect } from "@/components/ui/menu-select";
import { INBOX_ID } from "@/config/notes";
import { SHARE_COPY, SHARE_ICONS } from "@/config/shares";
import { ApiClientError } from "@/lib/api/client";
import { acceptShareRemote, blockSenderRemote, declineShareRemote, unblockRemote, type Incoming } from "@/lib/shares-api";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";

/**
 * "Được gửi cho bạn": the decks and notes other people sent to this person, at the top of the bell. "Thêm vào của tôi" makes a copy in their own
 * data (the lists are fetched again and the sync brings it in), "Bỏ qua" turns it down; nobody is told which and nothing is added without a click.
 * "Chặn người gửi" turns down everything that sender has waiting and stops them sending any more (the sender is not told; the toast offers "Bỏ chặn", the list in Cài đặt takes it back later).
 * A note goes into the category chosen above the button (Hộp thư unless the person picks another; the choice is only there when they have more than one).
 */
export function SharesSection({ shares, onLeave }: { shares: Incoming[]; onLeave: () => void }) {
  const client = useQueryClient();
  const router = useRouter();
  const notify = useUi((s) => s.notify);
  const categories = useNotes((s) => s.categories);
  /** Where each note waiting goes when it is added, by the id of the share (a note with no choice here goes to Hộp thư). */
  const [into, setInto] = useState<Record<string, string>>({});
  const refresh = (kind?: "deck" | "note") => {
    void client.invalidateQueries({ queryKey: ["shares"] });
    if (kind) void client.invalidateQueries({ queryKey: [kind === "deck" ? "decks" : "notes"] });
  };
  const accept = useMutation({
    mutationFn: (s: Incoming) => acceptShareRemote(s.id, s.kind === "note" && into[s.id] && into[s.id] !== INBOX_ID ? into[s.id] : null),
    onSuccess: (made, s) => {
      refresh(made.kind);
      // where it really went: the server falls back to Hộp thư for a category it does not know (one made on this device and not synced yet)
      const where = made.kind === "note" ? (categories.find((c) => c.id === (made.categoryId ?? INBOX_ID))?.name ?? "Hộp thư") : undefined;
      notify(SHARE_COPY.accepted(made.kind, s.title, where), 6000, {
        label: SHARE_COPY.open,
        run: () => {
          onLeave();
          if (made.kind === "note") useNotes.getState().selectCategory(categories.some((c) => c.id === made.categoryId) ? (made.categoryId as string) : INBOX_ID);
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
  const block = useMutation({
    mutationFn: (s: Incoming) => blockSenderRemote(s.id),
    onSuccess: (who) => {
      refresh();
      void client.invalidateQueries({ queryKey: ["share-blocks"] });
      notify(SHARE_COPY.blocked(who.name), 8000, {
        label: SHARE_COPY.unblockUndo,
        run: () => {
          void unblockRemote(who.id).then(() => client.invalidateQueries({ queryKey: ["share-blocks"] }));
        },
      });
    },
    onError: (e) => {
      refresh();
      notify(e instanceof ApiClientError && e.status === 404 ? SHARE_COPY.gone : SHARE_COPY.answerFailed);
    },
  });
  if (shares.length === 0) return null;
  const busy = accept.isPending || decline.isPending || block.isPending;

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
            {s.kind === "note" && categories.length > 1 && (
              <div className="mt-2.5 flex items-center gap-2">
                <span className="shrink-0 text-[13px] font-semibold text-muted">{SHARE_COPY.intoLabel}</span>
                <MenuSelect label={SHARE_COPY.intoLabel} value={into[s.id] ?? INBOX_ID} options={categories.map((c) => ({ id: c.id, label: c.name }))} onChange={(id) => setInto((cur) => ({ ...cur, [s.id]: id }))} className="min-h-9 flex-1" />
              </div>
            )}
            <div className="mt-2.5 flex gap-2">
              <Button variant="primary" size="sm" className="flex-1 px-3" disabled={busy} onClick={() => accept.mutate(s)}>
                {SHARE_COPY.accept}
              </Button>
              <Button size="sm" className="px-3" disabled={busy} onClick={() => decline.mutate(s)}>
                {SHARE_COPY.decline}
              </Button>
            </div>
            <button
              type="button"
              disabled={busy}
              title={SHARE_COPY.blockTip}
              aria-label={`${SHARE_COPY.block} ${s.senderName || ""}`.trim()}
              onClick={() => block.mutate(s)}
              className="mt-1 -mb-1 min-h-11 w-full cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-muted underline-offset-2 hover:text-ink hover:underline disabled:cursor-default disabled:opacity-45"
            >
              {SHARE_COPY.block}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
