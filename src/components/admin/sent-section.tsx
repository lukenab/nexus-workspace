"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { REVOKE_CHUNK, SENT_COPY, SENT_LIMIT } from "@/config/admin-sent";
import { dayMonth, SHARE_ICONS } from "@/config/shares";
import { dateTimeText } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { barShares, filterSent, groupSent, SENT_STATUSES, totalCounts, type SentCounts, type SentGroup, type SentPerson, type SentStatus } from "@/lib/sent-groups";
import { fetchShares, revokeShareRemote, revokeSharesRemote } from "@/lib/shares-api";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const FIELD = "min-h-10 min-w-0 rounded-xl border border-card-line bg-card px-3 text-[13px] text-ink";
/** The state of a share: one quiet pill for all four, told apart by the little dot and, for the two that ended without anything added, the grey text. */
const TAG = "inline-flex items-center gap-1.5 rounded-pill border border-card-line bg-track/60 px-3.5 py-2 text-[13px] leading-none font-bold whitespace-nowrap";
const STATUS_TEXT: Record<SentStatus, string> = { pending: "text-ink", accepted: "text-ink", declined: "text-muted", revoked: "text-muted" };
const STATUS_DOT: Record<SentStatus, string> = { pending: "bg-star-line", accepted: "bg-live", declined: "bg-muted", revoked: "border border-muted bg-transparent" };
/** The colours of the bar of a document: added (green), waiting (amber), turned down (grey). */
const BAR_FILL = { accepted: "bg-live", pending: "bg-star-line", declined: "bg-muted/60" } as const;
/** The columns of a person's line from the small breakpoint up: the same widths on every line, with or without a button. */
const PERSON = "flex flex-wrap items-center gap-x-4 gap-y-1.5 py-2.5 sm:grid sm:grid-cols-[minmax(0,1.2fr)_8rem_minmax(0,1fr)_5rem]";
/** A document's line from the small breakpoint up: the button that opens it (arrow, icon, name, bar) and a column of fixed width for "Thu hồi", so the bars start at the same place on every line. */
const HEAD = "flex flex-wrap items-center gap-x-3 gap-y-2 py-3 sm:grid sm:grid-cols-[minmax(0,1fr)_9.5rem]";
const HEAD_MAIN = "flex min-w-0 flex-[1_1_420px] flex-wrap items-center gap-x-3 gap-y-2 sm:grid sm:grid-cols-[1rem_2.25rem_minmax(0,1fr)_minmax(0,1fr)]";
const CHEVRON = "M9 6l6 6-6 6";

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

/** The little bar of a document: how much of it was added (green), still waits (amber) and was turned down (grey), of the people who have it. */
function Bar({ counts }: { counts: SentCounts }) {
  const share = barShares(counts);
  return (
    <div role="img" aria-label={SENT_COPY.barLabel(SENT_COPY.tally(counts))} className="flex h-2 w-full overflow-hidden rounded-pill bg-track">
      {(["accepted", "pending", "declined"] as const).map((s) => share[s] > 0 && <span key={s} className={BAR_FILL[s]} style={{ width: `${share[s]}%` }} />)}
    </div>
  );
}

function Pill({ status }: { status: SentStatus }) {
  return (
    <span className={cn(TAG, STATUS_TEXT[status], "justify-self-start")}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[status])} />
      {SENT_COPY.status[status]}
    </span>
  );
}

/**
 * The tab of what the owner has sent to other people: a line for each deck or note, with a bar and the count of how many added it, still have it waiting or turned it down,
 * and under it (open it) each person with their state, the ones still waiting first. A chip above picks one state, so "Đang chờ" lists only who has not answered.
 * What still waits can be taken back ("Thu hồi": one person, all of one document, or all of those in the list while a search is typed), after one question.
 */
export function SentSection() {
  const client = useQueryClient();
  const notify = useUi((s) => s.notify);
  const listId = useId();
  const sent = useQuery({ queryKey: ["shares", "sent"], queryFn: () => fetchShares(SENT_LIMIT), retry: false, refetchOnWindowFocus: true });
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<SentStatus | null>(null);
  /** The documents opened or closed by hand, by key; the rest follow `fresh`. */
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  /** What the open question is about: one share's id, "all" (the whole list), "doc:<key>", or nothing. */
  const [asking, setAsking] = useState<string | null>(null);
  const revoke = useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 1) return (await revokeShareRemote(ids[0]), 1);
      let done = 0;
      for (let i = 0; i < ids.length; i += REVOKE_CHUNK) done += await revokeSharesRemote(ids.slice(i, i + REVOKE_CHUNK));
      return done;
    },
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
  const typed = query.trim() !== "";
  const groups = groupSent(all);
  const matching = filterSent(groups, { query });
  const counts = totalCounts(matching);
  /** A chosen state nobody is in any more (after taking them back) falls back to all. */
  const status = chosen && counts[chosen] > 0 ? chosen : null;
  const shown = filterSent(matching, { status });
  const fresh = typed || status !== null || shown.length === 1;
  const isOpen = (g: SentGroup) => opened[g.key] ?? fresh;
  const waitingIds = [...new Set(shown.flatMap((g) => g.people.flatMap((p) => p.pendingIds)))];
  const rowButton = cn(buttonVariants({ variant: "secondary", size: "sm" }), "min-h-8 cursor-pointer px-3.5 text-[13px]");
  const chips: { status: SentStatus | null; label: string; n: number }[] = [{ status: null, label: SENT_COPY.filterAll, n: SENT_STATUSES.reduce((a, s) => a + counts[s], 0) }, ...SENT_STATUSES.filter((s) => counts[s] > 0).map((s) => ({ status: s, label: SENT_COPY.status[s], n: counts[s] }))];

  return (
    <section aria-labelledby="nx-ad-sent" className="flex flex-col gap-3 py-5">
      <div className="flex flex-col gap-2.5 px-[22px]">
        <h2 id="nx-ad-sent" className="m-0 text-lg font-extrabold">
          {SENT_COPY.title} <span className="text-sm font-semibold text-muted tabular-nums">({SENT_COPY.docs(groups.length)})</span>
        </h2>
        {all.length > 0 && (
          <>
            <div role="group" aria-label={SENT_COPY.filterLabel} className="flex flex-wrap gap-2">
              {chips.map((c) => {
                const on = status === c.status;
                return (
                  <button
                    key={c.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setChosen(c.status)}
                    className={cn("inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-pill border px-3.5 text-[13px] font-bold whitespace-nowrap text-ink transition-colors motion-reduce:transition-none", on ? "border-accent/40 bg-accent/10" : "border-card-line bg-card hover:bg-hover")}
                  >
                    {c.status && <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", STATUS_DOT[c.status])} />}
                    {c.label}
                    <span className="font-semibold text-muted tabular-nums">{c.n}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="search" aria-label={SENT_COPY.searchLabel} placeholder={SENT_COPY.searchPlaceholder} value={query} maxLength={100} onChange={(e) => { setQuery(e.target.value); setAsking(null); }} className={cn(FIELD, "w-full max-w-[420px] flex-[1_1_260px]")} />
              {typed && waitingIds.length > 0 && (
                <RevokeAsk
                  open={asking === "all"}
                  onOpenChange={(o) => setAsking(o ? "all" : null)}
                  trigger={{ className: cn(buttonVariants({ variant: "danger", size: "sm" }), "cursor-pointer px-4"), text: SENT_COPY.revokeAll(waitingIds.length) }}
                  title={SENT_COPY.revokeAllTitle(waitingIds.length)}
                  text={SENT_COPY.revokeAllAsk}
                  busy={revoke.isPending}
                  onConfirm={() => revoke.mutate(waitingIds)}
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
          {shown.map((g, index) => {
            const open = isOpen(g);
            const waiting = g.people.flatMap((p) => p.pendingIds);
            const panel = `${listId}-${index}`;
            return (
              <li key={g.key}>
                <div className={HEAD}>
                  <button type="button" aria-expanded={open} aria-controls={panel} aria-label={SENT_COPY.expand(g.title)} onClick={() => setOpened((cur) => ({ ...cur, [g.key]: !open }))} className={cn(HEAD_MAIN, "cursor-pointer rounded-xl border-0 bg-transparent p-0 text-left text-ink")}>
                    <Icon d={CHEVRON} size={16} strokeWidth={2.2} className={cn("shrink-0 text-muted transition-transform motion-reduce:transition-none", open && "rotate-90")} />
                    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-track text-ink">
                      <Icon d={SHARE_ICONS[g.kind]} size={17} strokeWidth={1.9} />
                    </span>
                    <span className="min-w-0 flex-[1_1_200px]">
                      <span className="block truncate text-sm font-bold">{g.title || SENT_COPY.untitled}</span>
                      <span className="mt-0.5 block text-[13px] text-muted sm:truncate">
                        {SENT_COPY.what(g.kind, g.deckKind, g.itemCount)} · {SENT_COPY.people(g.people.length)} · {SENT_COPY.lastSent(dayMonth(g.lastAt))}
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-[1_1_240px] flex-col gap-1.5 max-sm:basis-full max-sm:pl-[3.25rem]">
                      <Bar counts={g.counts} />
                      <span className="text-[13px] font-semibold text-muted tabular-nums">{SENT_COPY.tally(g.counts)}</span>
                    </span>
                  </button>
                  {waiting.length > 0 && (
                    <span className="sm:justify-self-end max-sm:pl-[3.25rem]">
                      <RevokeAsk
                        open={asking === `doc:${g.key}`}
                        onOpenChange={(o) => setAsking(o ? `doc:${g.key}` : null)}
                        trigger={{ className: rowButton, label: SENT_COPY.revokeDocLabel(g.title, waiting.length), text: SENT_COPY.revokeDoc(waiting.length) }}
                        title={SENT_COPY.revokeAllTitle(waiting.length)}
                        text={SENT_COPY.revokeAllAsk}
                        busy={revoke.isPending}
                        onConfirm={() => revoke.mutate(waiting)}
                      />
                    </span>
                  )}
                </div>
                {open && (
                  <ul id={panel} aria-label={g.title || SENT_COPY.untitled} className="m-0 mb-3 flex list-none flex-col divide-y divide-card-line/60 rounded-xl bg-track/30 p-0 px-4 sm:ml-[3.25rem]">
                    {g.people.map((p) => (
                      <PersonLine key={p.key} person={p} title={g.title} asking={asking} setAsking={setAsking} busy={revoke.isPending} onRevoke={() => revoke.mutate(p.pendingIds)} buttonClass={rowButton} />
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {all.length >= SENT_LIMIT && <p className="m-0 px-[22px] text-xs text-muted">{SENT_COPY.limit(SENT_LIMIT)}</p>}
    </section>
  );
}

/** One person of a document: who, the state, when, and "Thu hồi" while it waits. */
function PersonLine({ person: p, title, asking, setAsking, busy, onRevoke, buttonClass }: { person: SentPerson; title: string; asking: string | null; setAsking: (v: string | null) => void; busy: boolean; onRevoke: () => void; buttonClass: string }) {
  return (
    <li className={PERSON}>
      <span className="min-w-0 flex-[1_1_160px] truncate text-sm font-semibold">{p.name || SENT_COPY.someone}</span>
      <Pill status={p.status} />
      <span className="min-w-0 flex-[1_1_140px] text-[13px] text-muted tabular-nums">
        {SENT_COPY.when[p.status]} {dateTimeText(p.status === "pending" ? p.sentAt : (p.answeredAt ?? p.sentAt))}
      </span>
      {p.status === "pending" ? (
        <span className="sm:justify-self-end">
          <RevokeAsk
            open={asking === p.id}
            onOpenChange={(o) => setAsking(o ? p.id : null)}
            trigger={{ className: buttonClass, label: SENT_COPY.revokeLabel(title, p.name), text: SENT_COPY.revoke }}
            title={SENT_COPY.revokeTitle}
            text={SENT_COPY.revokeAsk}
            busy={busy}
            onConfirm={onRevoke}
          />
        </span>
      ) : (
        <span aria-hidden="true" className="max-sm:hidden" />
      )}
    </li>
  );
}
