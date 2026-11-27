"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { GEN_COUNTS, GEN_DELAY_MS, GEN_SAMPLE_ITEMS, KIND_LABEL, LEARN_COPY } from "@/config/learn";
import { AiDeckFlow } from "@/components/learn/ai-deck-flow";
import { SUBJECT_COPY } from "@/config/subjects";
import { useAiStatus } from "@/hooks/use-ai-status";
import { useSubjectList } from "@/hooks/use-subjects";
import { baseName, sampleItems } from "@/lib/learn";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";
import type { Deck, DeckKind } from "@/types/learn";

type Props = {
  /** Null = closed; `docId` is the document to start from (the first one when empty). */
  request: { id: number; docId: string | null } | null;
  today: number;
  onClose: () => void;
  onCreated: (deck: Deck) => void;
};

const KINDS: DeckKind[] = ["cards", "quiz"];
const CHOICE =
  "min-h-11 rounded-pill border border-card-line bg-card px-4 text-sm font-bold text-ink hover:bg-hover aria-pressed:border-selected aria-pressed:bg-selected aria-pressed:text-selected-ink";

/** "Tạo bộ thẻ từ tài liệu". In this preview it only makes a few sample items (about 1 second after pressing the button). */
export function CreateDeckDialog({ request, today, onClose, onCreated }: Props) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && <Choose key={request.id} docId={request.docId} today={today} onCreated={onCreated} />}
    </Dialog>
  );
}

/** With a server that has AI switched on the cards are made by AI from the document; anywhere else the preview makes a few sample items. */
function Choose({ docId, today, onCreated }: { docId: string | null; today: number; onCreated: (deck: Deck) => void }) {
  const { status, loaded, refresh } = useAiStatus();
  if (!loaded) {
    return (
      <DialogContent aria-describedby={undefined} className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
        <DialogTitle className="m-0 text-xl font-extrabold">Tạo bộ thẻ từ tài liệu</DialogTitle>
        <p role="status" className="m-0 py-6 text-center text-sm text-muted">
          {LEARN_COPY.loading}
        </p>
      </DialogContent>
    );
  }
  if (status) return <AiDeckFlow docId={docId} today={today} status={status} onStatus={refresh} onCreated={onCreated} />;
  return <Body docId={docId} today={today} onCreated={onCreated} />;
}

function Body({ docId, today, onCreated }: { docId: string | null; today: number; onCreated: (deck: Deck) => void }) {
  const docs = useLearn((s) => s.docs);
  const addDeck = useLearn((s) => s.addDeck);
  const { byId } = useSubjectList();
  const notify = useUi((s) => s.notify);
  const [chosen, setChosen] = useState(docId ?? docs[0]?.id ?? "");
  const [kind, setKind] = useState<DeckKind>("cards");
  const [count, setCount] = useState<number>(GEN_COUNTS[0]);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const doc = docs.find((d) => d.id === chosen);

  const create = () => {
    if (!doc || busy) return;
    setBusy(true);
    timer.current = setTimeout(() => {
      const id = crypto.randomUUID();
      const title = `${baseName(doc.name)} (mới)`;
      const deck: Deck = { id, subjectId: doc.subjectId, title, kind, lastAt: 0, items: sampleItems(id, baseName(doc.name), kind, GEN_SAMPLE_ITEMS, today) };
      addDeck(deck);
      notify(LEARN_COPY.deckDone);
      onCreated(deck);
    }, GEN_DELAY_MS);
  };

  return (
    <DialogContent aria-describedby="lr-gen-note" className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
      <div className="flex items-center justify-between gap-3">
        <DialogTitle className="m-0 text-xl font-extrabold">Tạo bộ thẻ từ tài liệu</DialogTitle>
        <DialogCloseButton className="size-11" />
      </div>

      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Nguồn
        <select
          value={chosen}
          disabled={busy}
          onChange={(e) => setChosen(e.target.value)}
          className="min-h-11 rounded-xl border border-card-line bg-card px-3 text-sm font-normal text-ink"
        >
          {docs.length === 0 && <option value="">Chưa có tài liệu nào</option>}
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({byId(d.subjectId)?.name ?? SUBJECT_COPY.noSubject})
            </option>
          ))}
        </select>
      </label>

      <div role="group" aria-label="Loại bộ thẻ" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Loại</span>
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} disabled={busy} className={CHOICE} onClick={() => setKind(k)}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Số lượng" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Số lượng</span>
        <div className="flex flex-wrap gap-1.5">
          {GEN_COUNTS.map((n) => (
            <button key={n} type="button" aria-pressed={count === n} disabled={busy} className={cn(CHOICE, "min-w-14 px-3.5")} onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>

      <p id="lr-gen-note" className="m-0 text-[13px] leading-normal text-muted">
        Bản xem trước: chỉ tạo {GEN_SAMPLE_ITEMS} mục mẫu. Khi làm thật, nội dung sẽ do AI sinh từ tài liệu hoặc ảnh bạn chọn.
      </p>
      <Button variant="primary" className="min-h-12 text-[15px]" disabled={busy || !doc} onClick={create}>
        {busy ? "Đang tạo…" : "Tạo bộ thẻ"}
      </Button>
    </DialogContent>
  );
}
