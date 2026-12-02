"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { SENT_COPY, SENT_LIMIT } from "@/config/admin-sent";
import { SHARE_ICONS } from "@/config/shares";
import { dateTimeText } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { fetchShares, revokeShareRemote, revokeSharesRemote, type Outgoing } from "@/lib/shares-api";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const FIELD = "min-h-10 min-w-0 rounded-xl border border-card-line bg-card px-3 text-[13px] text-ink";
const TAG = "inline-flex items-center rounded-pill px-2.5 py-0.5 text-[11.5px] font-bold whitespace-nowrap";
const STATUS_TAG: Record<Outgoing["status"], string> = {
  pending: "border border-star-line/60 bg-star/25 text-ink",
  accepted: "border border-live/50 text-live",
  declined: "border border-card-line text-muted",
  revoked: "border border-dashed border-card-line text-muted",
};

/** What matches the words typed: the title of what was sent, or who it was sent to (capitals and accents do not matter). */
export function matchesSent(s: Outgoing, query: string): boolean {
  const plain = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");
  const q = plain(query.trim());
  return q === "" || plain(s.title).includes(q) || plain(s.recipientName).includes(q);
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
  /** What is being asked about: one share's id, "all" (the whole list), or nothing. */
  const [asking, setAsking] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const revoke = useMutation({
    mutationFn: async (ids: string[]) => (ids.length === 1 ? ((await revokeShareRemote(ids[0])), 1) : revokeSharesRemote(ids)),
    onSuccess: (n) => {
      setAsking(null);
      setProblem("");
      void client.invalidateQueries({ queryKey: ["shares"] });
      if (n > 0) notify(SENT_COPY.revoked(n));
      else setProblem(SENT_COPY.nothingToRevoke);
    },
    onError: (e) => {
      setAsking(null);
      void client.invalidateQueries({ queryKey: ["shares"] });
      setProblem(e instanceof ApiClientError && e.status === 404 ? SENT_COPY.nothingToRevoke : SENT_COPY.revokeFailed);
    },
  });
  if (sent.isPending) return <p className="m-0 px-[22px] py-6 text-sm text-muted">{SENT_COPY.loading}</p>;
  if (sent.isError) return <p role="alert" className="m-0 px-[22px] py-6 text-sm font-semibold">{sent.error instanceof ApiClientError ? sent.error.message : SENT_COPY.loadError}</p>;

  const all = sent.data.outgoing;
  const shown = all.filter((s) => matchesSent(s, query));
  const count = (status: Outgoing["status"]) => all.filter((s) => s.status === status).length;
  const waiting = shown.filter((s) => s.status === "pending");
  const asked = (ids: string[]) => {
    setProblem("");
    revoke.mutate(ids);
  };

  return (
    <section aria-labelledby="nx-ad-sent" className="flex flex-col gap-3 py-5">
      <div className="flex flex-col gap-2 px-[22px]">
        <h2 id="nx-ad-sent" className="m-0 text-lg font-extrabold">
          {SENT_COPY.title} <span className="text-sm font-semibold text-muted tabular-nums">({all.length})</span>
        </h2>
        {all.length > 0 && (
          <>
            <p className="m-0 text-[13px] text-muted tabular-nums">{SENT_COPY.summary(count("pending"), count("accepted"), count("declined"), count("revoked"))}</p>
            <input type="search" aria-label={SENT_COPY.searchLabel} placeholder={SENT_COPY.searchPlaceholder} value={query} maxLength={100} onChange={(e) => { setQuery(e.target.value); setAsking(null); }} className={cn(FIELD, "max-w-[420px]")} />
            {query.trim() !== "" && waiting.length > 0 &&
              (asking === "all" ? (
                <div role="group" aria-label={SENT_COPY.revokeAll(waiting.length)} className="flex flex-wrap items-center gap-2">
                  <p className="m-0 min-w-0 flex-[1_1_260px] text-[13px] leading-snug">{SENT_COPY.revokeAllAsk(waiting.length)}</p>
                  <Button variant="danger" size="sm" disabled={revoke.isPending} onClick={() => asked(waiting.map((s) => s.id))}>
                    {SENT_COPY.revoke}
                  </Button>
                  <Button size="sm" disabled={revoke.isPending} onClick={() => setAsking(null)}>
                    {SENT_COPY.keep}
                  </Button>
                </div>
              ) : (
                <Button variant="danger" size="sm" className="self-start" onClick={() => setAsking("all")}>
                  {SENT_COPY.revokeAll(waiting.length)}
                </Button>
              ))}
            {problem && (
              <p role="alert" className="m-0 text-[13px] font-semibold text-danger">
                {problem}
              </p>
            )}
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
            <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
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
              <span className={cn(TAG, STATUS_TAG[s.status])}>{SENT_COPY.status[s.status]}</span>
              {s.status === "pending" &&
                (asking === s.id ? (
                  <div role="group" aria-label={SENT_COPY.revokeLabel(s.title, s.recipientName)} className="flex basis-full flex-wrap items-center justify-end gap-2">
                    <span className="mr-auto text-[13px]">{SENT_COPY.revokeAsk}</span>
                    <Button variant="danger" size="sm" disabled={revoke.isPending} onClick={() => asked([s.id])}>
                      {SENT_COPY.revoke}
                    </Button>
                    <Button size="sm" disabled={revoke.isPending} onClick={() => setAsking(null)}>
                      {SENT_COPY.keep}
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" className="px-3.5" aria-label={SENT_COPY.revokeLabel(s.title, s.recipientName)} onClick={() => setAsking(s.id)}>
                    {SENT_COPY.revoke}
                  </Button>
                ))}
            </li>
          ))}
        </ul>
      )}
      {all.length >= SENT_LIMIT && <p className="m-0 px-[22px] text-xs text-muted">{SENT_COPY.limit(SENT_LIMIT)}</p>}
    </section>
  );
}
