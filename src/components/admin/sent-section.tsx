"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SENT_COPY, SENT_LIMIT } from "@/config/admin-sent";
import { SHARE_ICONS } from "@/config/shares";
import { dateTimeText } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { fetchShares, revokeShareRemote, revokeSharesRemote, type Outgoing } from "@/lib/shares-api";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const FIELD = "min-h-10 min-w-0 rounded-xl border border-card-line bg-card px-3 text-[13px] text-ink";
/** The state of a share: one quiet pill for all four, told apart by the little dot and, for the two that ended without anything added, the grey text. */
const TAG = "inline-flex items-center gap-1.5 rounded-pill border border-card-line bg-track/60 px-3.5 py-2 text-[13px] leading-none font-bold whitespace-nowrap";
const STATUS_TEXT: Record<Outgoing["status"], string> = { pending: "text-ink", accepted: "text-ink", declined: "text-muted", revoked: "text-muted" };
const STATUS_DOT: Record<Outgoing["status"], string> = { pending: "bg-star-line", accepted: "bg-live", declined: "bg-muted", revoked: "border border-muted bg-transparent" };
/** The columns of a row from the small breakpoint up: the same widths on every row, with or without a button. */
const ROW = "flex flex-wrap items-center gap-x-4 gap-y-2 py-3 sm:grid sm:grid-cols-[2.25rem_minmax(0,1.4fr)_minmax(0,1fr)_8rem_5rem]";

/** What matches the words typed: the title of what was sent, or who it was sent to (capitals and accents do not matter). */
export function matchesSent(s: Outgoing, query: string): boolean {
  const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
  const q = plain(query.trim());
  return q === "" || plain(s.title).includes(q) || plain(s.recipientName).includes(q);
}

/** The question before something is taken back: a small window under the button, like the one of "Xóa dữ liệu mẫu", so the rows do not move. */
function RevokeAsk({ open, onOpenChange, trigger, title, text, busy, onConfirm, align = "end" }: { open: boolean; onOpenChange: (open: boolean) => void; trigger: { className: string; label?: string; text: string }; title: string; text: string; busy: boolean; onConfirm: () => void; align?: "start" | "end" }) {
  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger aria-label={trigger.label} className={trigger.className}>
        {trigger.text}
      </PopoverTrigger>
      <PopoverContent align={align} aria-label={title} className="w-[min(300px,calc(100vw-24px))] gap-3 p-4">
        <h3 className="m-0 text-base font-extrabold">{title}</h3>
        <p className="m-0 text-sm leading-snug text-muted">{text}</p>
        <div className="flex gap-2">
          <Button variant="danger" className="flex-1" disabled={busy} onClick={onConfirm}>
            {SENT_COPY.revoke}
          </Button>
          <Button onClick={() => onOpenChange(false)}>{SENT_COPY.keep}</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The tab of what the owner has sent to other people: what, to whom, when, and what became of it (waiting, added, turned down, or taken back).
 * What still waits for an answer can be taken back ("Thu hồi", one at a time, or all of those in the list while a search is typed), after one question.
 */
export function SentSection() {
  const client = useQueryClient();
  const notify = useUi((s) => s.notify);
  const sent = useQuery({ queryKey: ["shares", "sent"], queryFn: () => fetchShares(SENT_LIMIT), retry: false, refetchOnWindowFocus: true });
  const [query, setQuery] = useState("");
  /** What the open question is about: one share's id, "all" (the whole list), or nothing. */
  const [asking, setAsking] = useState<string | null>(null);
  const revoke = useMutation({
    mutationFn: async (ids: string[]) => (ids.length === 1 ? (await revokeShareRemote(ids[0]), 1) : revokeSharesRemote(ids)),
    onSuccess: (n) => {
      setAsking(null);
      void client.invalidateQueries({ queryKey: ["shares"] });
      notify(n > 0 ? SENT_COPY.revoked(n) : SENT_COPY.nothingToRevoke);
    },
    onError: (e) => {
      setAsking(null);
      void client.invalidateQueries({ queryKey: ["shares"] });
      notify(e instanceof ApiClientError && e.status === 404 ? SENT_COPY.nothingToRevoke : SENT_COPY.revokeFailed);
    },
  });
  if (sent.isPending) return <p className="m-0 px-[22px] py-6 text-sm text-muted">{SENT_COPY.loading}</p>;
  if (sent.isError) return <p role="alert" className="m-0 px-[22px] py-6 text-sm font-semibold">{sent.error instanceof ApiClientError ? sent.error.message : SENT_COPY.loadError}</p>;

  const all = sent.data.outgoing;
  const shown = all.filter((s) => matchesSent(s, query));
  const count = (status: Outgoing["status"]) => all.filter((s) => s.status === status).length;
  const waiting = shown.filter((s) => s.status === "pending");
  const rowButton = cn(buttonVariants({ variant: "secondary", size: "sm" }), "min-h-8 cursor-pointer px-3.5 text-[13px]");

  return (
    <section aria-labelledby="nx-ad-sent" className="flex flex-col gap-3 py-5">
      <div className="flex flex-col gap-2 px-[22px]">
        <h2 id="nx-ad-sent" className="m-0 text-lg font-extrabold">
          {SENT_COPY.title} <span className="text-sm font-semibold text-muted tabular-nums">({all.length})</span>
        </h2>
        {all.length > 0 && (
          <>
            <p className="m-0 text-[13px] text-muted tabular-nums">{SENT_COPY.summary(count("pending"), count("accepted"), count("declined"), count("revoked"))}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="search" aria-label={SENT_COPY.searchLabel} placeholder={SENT_COPY.searchPlaceholder} value={query} maxLength={100} onChange={(e) => { setQuery(e.target.value); setAsking(null); }} className={cn(FIELD, "w-full max-w-[420px] flex-[1_1_260px]")} />
              {query.trim() !== "" && waiting.length > 0 && (
                <RevokeAsk
                  open={asking === "all"}
                  onOpenChange={(o) => setAsking(o ? "all" : null)}
                  trigger={{ className: cn(buttonVariants({ variant: "danger", size: "sm" }), "cursor-pointer px-4"), text: SENT_COPY.revokeAll(waiting.length) }}
                  title={SENT_COPY.revokeAllTitle(waiting.length)}
                  text={SENT_COPY.revokeAllAsk}
                  busy={revoke.isPending}
                  onConfirm={() => revoke.mutate(waiting.map((s) => s.id))}
                  align="start"
                />
              )}
            </div>
          </>
        )}
      </div>

      {all.length === 0 ? (
        <p className="m-0 px-[22px] text-sm text-muted">{SENT_COPY.empty}</p>
      ) : shown.length === 0 ? (
        <p className="m-0 px-[22px] text-sm text-muted">{SENT_COPY.noMatch}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-card-line p-0 px-[22px]">
          {shown.map((s) => (
            <li key={s.id} className={ROW}>
              <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-track text-ink">
                <Icon d={SHARE_ICONS[s.kind]} size={17} strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-[1_1_240px]">
                <div className="truncate text-sm font-bold">{s.title || SENT_COPY.untitled}</div>
                <div className="mt-0.5 truncate text-[13px] text-muted">{SENT_COPY.what(s.kind, s.deckKind, s.itemCount)}</div>
              </div>
              <div className="min-w-0 flex-[1_1_200px] text-[13px]">
                <div className="truncate font-semibold">{SENT_COPY.to(s.recipientName)}</div>
                <div className="text-muted tabular-nums">{dateTimeText(s.createdAt)}</div>
              </div>
              <span className={cn(TAG, STATUS_TEXT[s.status], "justify-self-start")}>
                <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[s.status])} />
                {SENT_COPY.status[s.status]}
              </span>
              {s.status === "pending" && (
                <span className="sm:justify-self-end">
                  <RevokeAsk
                    open={asking === s.id}
                    onOpenChange={(o) => setAsking(o ? s.id : null)}
                    trigger={{ className: rowButton, label: SENT_COPY.revokeLabel(s.title, s.recipientName), text: SENT_COPY.revoke }}
                    title={SENT_COPY.revokeTitle}
                    text={SENT_COPY.revokeAsk}
                    busy={revoke.isPending}
                    onConfirm={() => revoke.mutate([s.id])}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {all.length >= SENT_LIMIT && <p className="m-0 px-[22px] text-xs text-muted">{SENT_COPY.limit(SENT_LIMIT)}</p>}
    </section>
  );
}
