"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { dayMonth, MAX_SEND_AT_ONCE, SHARE_COPY } from "@/config/shares";
import { useNotesWithFiles } from "@/hooks/use-task-files";
import { ApiClientError } from "@/lib/api/client";
import { sendToMany } from "@/lib/share-many";
import { fetchRecipients, lookupRecipient, sendShare, sendSharesBatch, type Recipient, type ShareKind } from "@/lib/shares-api";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

type Props = {
  open: boolean;
  onClose: () => void;
  kind: ShareKind;
  /** The id of the deck or note on the server, and what to call it. */
  sourceId: string;
  title: string;
  itemCount?: number;
  /** Several notes to send together (two or more; picked in the list): the people are asked once and every note goes to every one of them, in one request. */
  many?: { sourceId: string; title: string }[];
  /** Called when everything was sent (just before the dialog closes), so the page can leave the state of picking. */
  onSent?: () => void;
};

const label = (p: Recipient) => p.name || p.email;
const looksLikeEmail = (s: string) => /^\S+@\S+\.\S+$/.test(s);
const CHECK = "M5 12.5l4.5 4.5L19 7.5";
/** The dot of what became of an earlier send: waiting amber, added green, turned down grey (as in the "Đã gửi" tab). */
const SENT_DOT = { pending: "bg-star-line", accepted: "bg-live", declined: "bg-muted" } as const;

/**
 * "Gửi cho người dùng": tick one or several people (up to MAX_SEND_AT_ONCE), then send. Each person gets their own copy in their bell and decides for themselves; nothing of the sender's own data is
 * opened. The owner of the project picks from everybody who signed in; anybody else picks from the people they sent to before and finds a new one by typing their e-mail address in the box
 * (POST /api/shares/lookup, which answers the same whether the address has no account or the person blocked them). The list (GET /api/shares/recipients) says for each person who already got this deck or note
 * what became of it (waiting, added, turned down), with one button to tick everybody who has not got it yet.
 * With `many` (notes) it sends all of them to all the people at once, and says when a note has files attached, which do not go with it.
 */
export function ShareDialog({ open, onClose, kind, sourceId, title, itemCount = 0, many, onSent }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-labelledby="nx-share-h" className="w-[min(480px,calc(100%-32px))] gap-3.5 px-6 py-[22px]">
        {open && <ShareForm onClose={onClose} kind={kind} sourceId={sourceId} title={title} itemCount={itemCount} many={many && many.length > 1 ? many : undefined} onSent={onSent} />}
      </DialogContent>
    </Dialog>
  );
}

function ShareForm({ onClose, kind, sourceId, title, itemCount, many, onSent }: Omit<Props, "open"> & { itemCount: number }) {
  const notify = useUi((s) => s.notify);
  const client = useQueryClient();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  /** People found by their address in this dialog (they are not in the list yet), kept so they stay ticked and listed. */
  const [found, setFound] = useState<Recipient[]>([]);
  const [error, setError] = useState("");
  const ids = many ? many.map((m) => m.sourceId) : [sourceId];
  // several documents have no single "already sent" to mark, so the list is asked for without it
  const people = useQuery({ queryKey: many ? ["share-recipients", "batch"] : ["share-recipients", kind, sourceId, title], queryFn: () => (many ? fetchRecipients() : fetchRecipients({ kind, title, sourceId })), staleTime: 0, retry: false });
  const withFiles = useNotesWithFiles(kind === "note" ? ids : []);
  const listed = people.data?.people ?? [];
  const all = [...listed, ...found.filter((f) => !listed.some((p) => p.id === f.id))];
  const sentOn = people.data?.sent ?? {};
  /** The owner sees everybody; anybody else types an address to find a new person. */
  const byAddress = people.data?.everyone === false;

  const send = useMutation({
    mutationFn: async (who: Recipient[]): Promise<{ sent: number; failed: Recipient[]; problem: ApiClientError | null; gone: boolean; slowDown: string | null }> => {
      if (!many) {
        const r = await sendToMany(who, (p) => sendShare({ recipientId: p.id, kind, sourceId }));
        return { sent: r.sent.length, failed: r.failed, problem: r.problem, gone: false, slowDown: r.slowDown?.message ?? null };
      }
      // one request for every pair; the pairs it could not send say which people to try again, and a note that failed for everybody is gone or too big
      const r = await sendSharesBatch({ recipientIds: who.map((p) => p.id), kind, sourceIds: ids });
      const bad = new Set(r.failed.map((f) => f.recipientId));
      const refused = ids.some((id) => r.failed.filter((f) => f.sourceId === id && f.status !== 429).length >= who.length);
      return { sent: r.sent, failed: who.filter((p) => bad.has(p.id)), problem: null, gone: refused, slowDown: r.failed.some((f) => f.status === 429) ? SHARE_COPY.waiting : null };
    },
    onSuccess: ({ sent, failed, problem, gone, slowDown }, who) => {
      void client.invalidateQueries({ queryKey: ["shares"] });
      void client.invalidateQueries({ queryKey: ["share-recipients"] });
      if (failed.length === 0) {
        notify(many ? SHARE_COPY.sentBatch(ids.length, who.length) : who.length === 1 ? SHARE_COPY.sent(title, label(who[0])) : SHARE_COPY.sentMany(title, sent));
        onSent?.();
        onClose();
        return;
      }
      // keep the dialog open with only the people it did not reach still ticked, so one more click tries them again
      setPicked(failed.map((p) => p.id));
      if (gone) setError(SHARE_COPY.someNotesGone);
      else if (problem) setError(problem.status === 404 ? SHARE_COPY.notSynced : problem.message);
      else if (slowDown) setError(slowDown);
      else setError(many ? SHARE_COPY.partialBatch(sent, failed.map(label)) : SHARE_COPY.partial(sent, failed.map(label)));
    },
    onError: (e) => setError(e instanceof ApiClientError && e.status === 429 ? e.message : SHARE_COPY.failed),
  });

  /** Looks for a person by the address typed in the box and, when found, lists them and ticks them. */
  const find = useMutation({
    mutationFn: (email: string) => lookupRecipient(email),
    onSuccess: (person) => {
      setFound((cur) => (cur.some((p) => p.id === person.id) ? cur : [...cur, person]));
      setPicked((cur) => (cur.includes(person.id) || cur.length >= MAX_SEND_AT_ONCE ? cur : [...cur, person.id]));
      setQ("");
      setError("");
    },
    onError: (e) => setError(e instanceof ApiClientError && e.status === 404 ? SHARE_COPY.notFound : e instanceof ApiClientError && e.status === 429 ? SHARE_COPY.lookupLimit : SHARE_COPY.failed),
  });

  const needle = q.trim().toLowerCase();
  const shown = all.filter((p) => !needle || label(p).toLowerCase().includes(needle) || p.email.toLowerCase().includes(needle));
  const full = picked.length >= MAX_SEND_AT_ONCE;
  /** What the box holds is an address nobody in the list has: the button that looks for it. */
  const lookFor = byAddress && looksLikeEmail(needle) && !all.some((p) => p.email.toLowerCase() === needle) ? q.trim() : "";
  const chosen = picked.flatMap((id) => all.find((p) => p.id === id) ?? []);

  const toggle = (id: string) => {
    setError("");
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= MAX_SEND_AT_ONCE ? cur : [...cur, id]));
  };
  /** Everybody shown who has not got it yet (nobody has, the first time): what the button above the list ticks, as many as there is room for. Somebody who has it waiting, added or turned down is left for the sender to tick by hand. */
  const unsent = shown.filter((p) => !sentOn[p.id]);
  const anySent = Object.keys(sentOn).length > 0;
  const pickAll = () => {
    setError("");
    setPicked([...picked, ...unsent.map((p) => p.id).filter((id) => !picked.includes(id))].slice(0, MAX_SEND_AT_ONCE));
  };

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle id="nx-share-h" className="m-0 text-xl font-extrabold">
            {SHARE_COPY.title}
          </DialogTitle>
          <p className="mt-1 mb-0 text-sm font-semibold break-words text-muted">
            {many ? `${SHARE_COPY.whatMany(many.length)}: ${many.slice(0, 3).map((m) => m.title || "Chưa đặt tên").join(", ")}${many.length > 3 ? "…" : ""}` : SHARE_COPY.what(kind, title, itemCount)}
          </p>
        </div>
        <DialogCloseButton />
      </div>
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setError("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && lookFor && !find.isPending) find.mutate(lookFor);
        }}
        type={byAddress ? "email" : "text"}
        inputMode={byAddress ? "email" : undefined}
        autoComplete="off"
        placeholder={byAddress ? SHARE_COPY.searchEmail : SHARE_COPY.search}
        aria-label={byAddress ? SHARE_COPY.searchEmail : SHARE_COPY.search}
        className="min-h-11 rounded-xl border border-card-line bg-card px-3 text-sm text-ink"
      />
      {lookFor && (
        <Button size="sm" className="self-start px-3.5" disabled={find.isPending} onClick={() => find.mutate(lookFor)}>
          {find.isPending ? SHARE_COPY.finding : SHARE_COPY.find(lookFor)}
        </Button>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span aria-live="polite" className="text-[13px] font-semibold text-muted tabular-nums">
          {SHARE_COPY.picked(picked.length, MAX_SEND_AT_ONCE)}
        </span>
        <span className="flex items-center gap-3">
          <button type="button" onClick={pickAll} disabled={unsent.length === 0 || full} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-accent disabled:cursor-default disabled:opacity-40 dark:text-focus">
            {anySent ? SHARE_COPY.pickUnsent(unsent.length) : SHARE_COPY.pickAll}
          </button>
          <button type="button" onClick={() => { setPicked([]); setError(""); }} disabled={picked.length === 0} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-accent disabled:cursor-default disabled:opacity-40 dark:text-focus">
            {SHARE_COPY.pickNone}
          </button>
        </span>
      </div>
      <div role="group" aria-label={SHARE_COPY.title} className="nx-scroll flex max-h-[min(280px,40dvh)] flex-col gap-1 overflow-y-auto">
        {people.isPending ? (
          <p className="m-0 py-3 text-sm text-muted">{SHARE_COPY.loading}</p>
        ) : people.isError ? (
          <p role="alert" className="m-0 py-3 text-sm text-danger">
            {SHARE_COPY.loadFailed}
          </p>
        ) : shown.length === 0 ? (
          <p className="m-0 py-3 text-sm text-muted">{all.length === 0 ? (byAddress ? SHARE_COPY.noContacts : SHARE_COPY.noPeople) : lookFor ? "" : SHARE_COPY.noMatch}</p>
        ) : (
          shown.map((p) => {
            const on = picked.includes(p.id);
            const before = sentOn[p.id];
            return (
              <button
                key={p.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                disabled={!on && full}
                onClick={() => toggle(p.id)}
                className={cn("flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-1.5 text-left text-ink transition-colors disabled:cursor-default disabled:opacity-45 motion-reduce:transition-none", on ? "border-accent/40 bg-accent/10" : "border-transparent bg-transparent enabled:hover:bg-hover")}
              >
                <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-md border-[1.5px] text-white", on ? "border-accent bg-accent" : "border-card-line")}>
                  {on && <Icon d={CHECK} size={14} strokeWidth={2.6} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="max-w-full truncate text-sm font-bold">{p.name || SHARE_COPY.anonymous}</span>
                  <span className="max-w-full truncate text-xs text-muted">{p.email}</span>
                </span>
                {before && (
                  <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-pill border border-card-line bg-track/60 px-2.5 py-1 text-[12px] leading-none font-bold whitespace-nowrap", before.status === "declined" ? "text-muted" : "text-ink")}>
                    <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", SENT_DOT[before.status])} />
                    {SHARE_COPY.state[before.status]} {dayMonth(before.at)}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
      {full && <p className="m-0 text-xs text-muted">{SHARE_COPY.full(MAX_SEND_AT_ONCE)}</p>}
      {withFiles > 0 && (
        <p role="note" className="m-0 text-xs leading-snug font-semibold text-ink">
          {many ? SHARE_COPY.filesMany(withFiles, many.length) : SHARE_COPY.filesOne}
        </p>
      )}
      <p className="m-0 text-xs leading-snug text-muted">{byAddress ? SHARE_COPY.hintOthers : SHARE_COPY.hint}</p>
      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" className="px-3.5" onClick={onClose}>
          {SHARE_COPY.cancel}
        </Button>
        <Button
          variant="primary"
          size="sm"
          className="px-4"
          disabled={chosen.length === 0 || send.isPending}
          onClick={() => {
            setError("");
            send.mutate(chosen);
          }}
        >
          {send.isPending ? SHARE_COPY.sending : many && chosen.length > 0 ? SHARE_COPY.sendBatch(many.length, chosen.length) : chosen.length === 1 ? `${SHARE_COPY.send} cho ${label(chosen[0])}` : chosen.length > 1 ? SHARE_COPY.sendMany(chosen.length) : SHARE_COPY.send}
        </Button>
      </div>
    </>
  );
}
