"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ACCOUNT_COPY, ACCOUNT_DELETE_WORD } from "@/config/account";
import { ApiClientError } from "@/lib/api/client";
import { deleteMyAccount } from "@/lib/account-api";
import { signOutAction } from "@/lib/auth/sign-out";

const FIELD = "min-h-11 w-full rounded-xl border border-card-line bg-card px-3 text-sm text-ink";

/** Asks the person to type the word before the account and everything in it is deleted for good, then signs them out. */
export function DeleteAccountDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [, startSignOut] = useTransition();
  const ready = typed.trim().toUpperCase() === ACCOUNT_DELETE_WORD;

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) {
      setTyped("");
      setError("");
    }
    onOpenChange(next);
  };

  const confirm = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteMyAccount(typed);
      startSignOut(() => signOutAction());
    } catch (e) {
      setBusy(false);
      setError(e instanceof ApiClientError ? e.message : "Có lỗi xảy ra. Hãy thử lại sau.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent aria-describedby="nx-del-note" className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="m-0 text-xl font-extrabold">{ACCOUNT_COPY.dialogTitle}</DialogTitle>
          <DialogCloseButton className="size-11" />
        </div>
        <p id="nx-del-note" className="m-0 text-sm leading-normal text-muted">
          {ACCOUNT_COPY.dialogText}
        </p>
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          {ACCOUNT_COPY.dialogLabel}
          <input
            value={typed}
            onChange={(e) => (setTyped(e.target.value), setError(""))}
            onKeyDown={(e) => e.key === "Enter" && void confirm()}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            aria-invalid={error !== ""}
            className={FIELD}
          />
        </label>
        {error && (
          <p role="alert" className="m-0 text-[13px] text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={busy} onClick={() => close(false)}>
            {ACCOUNT_COPY.dialogCancel}
          </Button>
          <Button variant="danger" disabled={!ready || busy} onClick={() => void confirm()}>
            {busy ? ACCOUNT_COPY.dialogBusy : ACCOUNT_COPY.dialogConfirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
