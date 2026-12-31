"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SettingRow } from "@/components/settings/setting-row";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { MAVIS_COPY as COPY } from "@/config/mavis";
import { useNowMinute } from "@/hooks/use-now";
import { ApiClientError, apiFetch } from "@/lib/api/client";
import { lastSyncLabel } from "@/lib/gmail";
import { fetchMe } from "@/lib/tasks-api";
import { useUi } from "@/stores/ui-store";

const PATH = "/api/admin/device-key";
const STATE = ["device-key"];
type KeyState = { connected: boolean; createdAt: string | null; lastUsedAt: string | null };

/** "Mavis" in Cài đặt → Tài khoản: only for the owner of the project. For anybody else there is no row and nothing is asked of the server (which refuses them anyway). */
export function MavisRow() {
  const me = useQuery({ queryKey: ["me"], queryFn: fetchMe, staleTime: 5 * 60_000, retry: 1 });
  return me.data?.owner === true ? <OwnerRow /> : null;
}

function OwnerRow() {
  const client = useQueryClient();
  const notify = useUi((s) => s.notify);
  const now = useNowMinute();
  const [asking, setAsking] = useState<null | "renew" | "off">(null);
  const [key, setKey] = useState("");
  const state = useQuery({ queryKey: STATE, queryFn: () => apiFetch<KeyState>(PATH), retry: 1, refetchInterval: 60_000 });

  // An unconfirmed question expires on its own.
  useEffect(() => {
    if (!asking) return;
    const t = window.setTimeout(() => setAsking(null), 6000);
    return () => window.clearTimeout(t);
  }, [asking]);

  const settled = () => {
    setAsking(null);
    void client.invalidateQueries({ queryKey: STATE });
  };
  const failed = (e: unknown) => notify(e instanceof ApiClientError ? e.message : COPY.failed);
  // The key lives only in this component, until the box is closed: gcTime 0 keeps it out of the cache of the queries.
  const make = useMutation({ mutationFn: () => apiFetch<{ key: string }>(PATH, { method: "POST" }), gcTime: 0, onSuccess: (r) => setKey(r.key), onError: failed, onSettled: settled });
  const remove = useMutation({ mutationFn: () => apiFetch(PATH, { method: "DELETE" }), onSuccess: () => notify(COPY.disconnected), onError: failed, onSettled: settled });
  const busy = make.isPending || remove.isPending;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(key);
      notify(COPY.copied);
    } catch {
      notify(COPY.copyFailed);
    }
  };
  const close = () => {
    setKey("");
    make.reset();
  };

  const used = state.data?.lastUsedAt ? COPY.used(lastSyncLabel(Date.parse(state.data.lastUsedAt), now?.getTime() ?? Date.parse(state.data.lastUsedAt))) : COPY.unused;
  const description = asking === "renew" ? COPY.renewText : state.isError ? COPY.failed : !state.data ? COPY.checking : state.data.connected ? COPY.on(used) : COPY.off;

  return (
    <>
      <SettingRow id="nx-r-mv" title={COPY.title} description={<span role="status">{description}</span>}>
        {state.data && !state.data.connected && (
          <Button variant="primary" aria-describedby="nx-r-mv-desc" disabled={busy} onClick={() => make.mutate()}>
            {COPY.connect}
          </Button>
        )}
        {state.data?.connected && asking === null && (
          <>
            <Button aria-describedby="nx-r-mv-desc" disabled={busy} onClick={() => setAsking("renew")}>
              {COPY.renew}
            </Button>
            <Button variant="danger" aria-describedby="nx-r-mv-desc" disabled={busy} onClick={() => setAsking("off")}>
              {COPY.disconnect}
            </Button>
          </>
        )}
        {state.data?.connected && asking !== null && (
          <>
            <Button disabled={busy} onClick={() => setAsking(null)}>
              {COPY.cancel}
            </Button>
            <Button variant="danger" aria-describedby="nx-r-mv-desc" disabled={busy} onClick={() => (asking === "renew" ? make.mutate() : remove.mutate())}>
              {asking === "renew" ? COPY.renewConfirm : COPY.disconnectConfirm}
            </Button>
          </>
        )}
      </SettingRow>
      <Dialog open={key !== ""} onOpenChange={(open) => !open && close()}>
        <DialogContent aria-describedby="nx-mv-note" className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="m-0 text-xl font-extrabold">{COPY.dialogTitle}</DialogTitle>
            <DialogCloseButton className="size-11" />
          </div>
          <p id="nx-mv-note" className="m-0 text-sm leading-normal text-muted">
            {COPY.dialogText}
          </p>
          <div className="flex gap-2">
            <input readOnly value={key} aria-label={COPY.keyLabel} onFocus={(e) => e.target.select()} className="min-h-11 min-w-0 flex-1 rounded-xl border border-card-line bg-card px-3 font-mono text-[13px] text-ink" />
            <Button variant="primary" onClick={() => void copy()}>
              {COPY.copy}
            </Button>
          </div>
          <p className="m-0 text-sm leading-normal text-muted">{COPY.dialogWarning}</p>
          <div className="flex justify-end">
            <Button onClick={close}>{COPY.done}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
