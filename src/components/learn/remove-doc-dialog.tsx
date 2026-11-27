"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { LEARN_COPY } from "@/config/learn";
import type { LearnDoc } from "@/types/learn";

type Props = {
  /** The document to remove; null = closed. */
  doc: LearnDoc | null;
  onCancel: () => void;
  /** Removes it (the page closes the dialog when this is done). */
  onConfirm: (doc: LearnDoc) => Promise<void>;
};

/**
 * "Xóa tài liệu?": the confirmation before a file is removed for good. It is a dialog of the app (not the browser's own box), the
 * focus starts on "Hủy" so a stray Enter never deletes, and while the file is being removed both buttons wait.
 */
export function RemoveDocDialog({ doc, onCancel, onConfirm }: Props) {
  return (
    <Dialog open={doc !== null} onOpenChange={(open) => !open && onCancel()}>
      {doc && <Body key={doc.id} doc={doc} onCancel={onCancel} onConfirm={onConfirm} />}
    </Dialog>
  );
}

function Body({ doc, onCancel, onConfirm }: { doc: LearnDoc; onCancel: () => void; onConfirm: Props["onConfirm"] }) {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    await onConfirm(doc);
  };
  return (
    <DialogContent aria-describedby="lr-rm-body" className="w-[min(440px,calc(100%-32px))] gap-3 p-[22px_22px_20px]">
      <DialogTitle className="m-0 text-xl font-extrabold">{LEARN_COPY.removeDocTitle}</DialogTitle>
      <p className="m-0 min-w-0 text-[15px] font-bold break-words" title={doc.name}>
        {doc.name}
      </p>
      <p id="lr-rm-body" className="m-0 text-[14px] leading-normal text-muted">
        {LEARN_COPY.removeDocBody}
      </p>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <Button autoFocus disabled={busy} onClick={onCancel}>
          {LEARN_COPY.removeDocCancel}
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => void confirm()}>
          {busy ? LEARN_COPY.removingDoc : LEARN_COPY.removeDocConfirm}
        </Button>
      </div>
    </DialogContent>
  );
}
