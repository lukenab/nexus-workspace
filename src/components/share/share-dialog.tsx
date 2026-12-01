"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { SHARE_COPY } from "@/config/shares";
import { ApiClientError } from "@/lib/api/client";
import { fetchRecipients, sendShare, type Recipient, type ShareKind } from "@/lib/shares-api";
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
};

const label = (p: Recipient) => p.name || p.email;

/**
 * "Gửi cho người dùng" (the owner only): pick one of the people who signed in, then send. The person gets a copy in their bell and decides
 * for themselves; nothing of the sender's own data is opened. The list is the owner's alone (GET /api/shares/recipients).
 */
export function ShareDialog({ open, onClose, kind, sourceId, title, itemCount = 0 }: Props) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-labelledby="nx-share-h" className="w-[min(480px,calc(100%-32px))] gap-3.5 px-6 py-[22px]">
        {open && <ShareForm onClose={onClose} kind={kind} sourceId={sourceId} title={title} itemCount={itemCount} />}
      </DialogContent>
    </Dialog>
  );
}

function ShareForm({ onClose, kind, sourceId, title, itemCount }: Omit<Props, "open"> & { itemCount: number }) {
  const notify = useUi((s) => s.notify);
  const client = useQueryClient();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Recipient | null>(null);
  const [error, setError] = useState("");
  const people = useQuery({ queryKey: ["share-recipients"], queryFn: fetchRecipients, staleTime: 60_000, retry: false });
  const send = useMutation({
    mutationFn: sendShare,
    onSuccess: (share) => {
      void client.invalidateQueries({ queryKey: ["shares"] });
      notify(SHARE_COPY.sent(title, share.recipientName));
      onClose();
    },
    onError: (e) => setError(e instanceof ApiClientError && e.status === 404 ? SHARE_COPY.notSynced : e instanceof ApiClientError && e.status === 422 ? e.message : SHARE_COPY.failed),
  });

  const needle = q.trim().toLowerCase();
  const shown = (people.data ?? []).filter((p) => !needle || label(p).toLowerCase().includes(needle) || p.email.toLowerCase().includes(needle));

  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <DialogTitle id="nx-share-h" className="m-0 text-xl font-extrabold">
            {SHARE_COPY.title}
          </DialogTitle>
          <p className="mt-1 mb-0 text-sm font-semibold break-words text-muted">{SHARE_COPY.what(kind, title, itemCount)}</p>
        </div>
        <DialogCloseButton />
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={SHARE_COPY.search} aria-label={SHARE_COPY.search} className="min-h-11 rounded-xl border border-card-line bg-card px-3 text-sm text-ink" />
      <div role="radiogroup" aria-label={SHARE_COPY.title} className="nx-scroll flex max-h-[min(280px,40dvh)] flex-col gap-1 overflow-y-auto">
        {people.isPending ? (
          <p className="m-0 py-3 text-sm text-muted">{SHARE_COPY.loading}</p>
        ) : people.isError ? (
          <p role="alert" className="m-0 py-3 text-sm text-danger">
            {SHARE_COPY.loadFailed}
          </p>
        ) : shown.length === 0 ? (
          <p className="m-0 py-3 text-sm text-muted">{people.data.length === 0 ? SHARE_COPY.noPeople : SHARE_COPY.noMatch}</p>
        ) : (
          shown.map((p) => {
            const on = picked?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setPicked(p);
                  setError("");
                }}
                className={cn("flex min-h-12 w-full cursor-pointer flex-col items-start justify-center rounded-xl border px-3 py-1.5 text-left text-ink", on ? "border-selected bg-selected text-selected-ink" : "border-transparent bg-transparent hover:bg-hover")}
              >
                <span className="max-w-full truncate text-sm font-bold">{p.name || SHARE_COPY.anonymous}</span>
                <span className={cn("max-w-full truncate text-xs", on ? "opacity-80" : "text-muted")}>{p.email}</span>
              </button>
            );
          })
        )}
      </div>
      <p className="m-0 text-xs leading-snug text-muted">{SHARE_COPY.hint}</p>
      {error && (
        <p role="alert" className="m-0 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button size="sm" className="px-3.5" onClick={onClose}>
          {SHARE_COPY.cancel}
        </Button>
        <Button variant="primary" size="sm" className="px-4" disabled={!picked || send.isPending} onClick={() => picked && send.mutate({ recipientId: picked.id, kind, sourceId })}>
          {send.isPending ? SHARE_COPY.sending : picked ? `${SHARE_COPY.send} cho ${label(picked)}` : SHARE_COPY.send}
        </Button>
      </div>
    </>
  );
}
