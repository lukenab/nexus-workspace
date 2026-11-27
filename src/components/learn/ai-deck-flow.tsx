"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { AI_COUNTS, AI_FOCUS_MAX, AI_TEXT_MAX, AI_TEXT_MIN } from "@/config/ai";
import { AI_COPY, KIND_LABEL, LEARN_COPY, START_EASE } from "@/config/learn";
import { SUBJECT_COPY } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { giveAiConsentRemote, startDeckJobRemote, type AiStatus, type DeckDraft, type StartInput } from "@/lib/ai-api";
import { waitForJob } from "@/lib/ai-poll";
import { ApiClientError } from "@/lib/api/client";
import { live } from "@/lib/archive";
import { noteToText } from "@/lib/notes";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";
import { useNotes } from "@/stores/notes-store";
import { useUi } from "@/stores/ui-store";
import type { Deck, DeckKind, LearnItem } from "@/types/learn";

const CHOICE =
  "min-h-11 rounded-pill border border-card-line bg-card px-4 text-sm font-bold text-ink hover:bg-hover aria-pressed:border-selected aria-pressed:bg-selected aria-pressed:text-selected-ink disabled:opacity-60";
const FIELD = "min-h-11 rounded-xl border border-card-line bg-card px-3 text-sm font-normal text-ink";

type Props = {
  docId: string | null;
  today: number;
  status: AiStatus;
  onStatus: () => void;
  onCreated: (deck: Deck) => void;
};

type Step =
  | { name: "form" }
  | { name: "working" }
  | { name: "review"; draft: DeckDraft; subjectId: string | null }
  | { name: "failed"; message: string };

/** A draft item the person may take out or change before it is saved. */
type Row = { id: string; keep: boolean; q: string; a: string; ex?: string; src?: string; opts?: string[]; ans?: number };

/** "Tạo bộ thẻ từ tài liệu" with AI: choose, wait, look at what came back and take out what is wrong, then save. */
export function AiDeckFlow({ docId, today, status, onStatus, onCreated }: Props) {
  const docs = useLearn((s) => s.docs);
  const addDeck = useLearn((s) => s.addDeck);
  const notify = useUi((s) => s.notify);
  const { byId, active } = useSubjectList();
  const notes = useNotes((s) => s.notes);
  // Only a document with a file there can be read by the AI.
  const usable = docs.filter((d) => d.hasFile);
  const myNotes = live(notes).filter((n) => noteToText(n).length > 0);
  const [source, setSource] = useState<"doc" | "text" | "note">(docId || usable.length > 0 ? "doc" : "text");
  const [chosen, setChosen] = useState(docId && usable.some((d) => d.id === docId) ? docId : (usable[0]?.id ?? ""));
  const [text, setText] = useState("");
  const [noteId, setNoteId] = useState(myNotes[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [kind, setKind] = useState<DeckKind>("cards");
  const [count, setCount] = useState<number>(AI_COUNTS[1]);
  const [focus, setFocus] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [step, setStep] = useState<Step>({ name: "form" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stopped = useRef({ value: false });
  useEffect(() => {
    const flag = stopped.current;
    return () => void (flag.value = true);
  }, []);

  const doc = usable.find((d) => d.id === chosen);
  const note = myNotes.find((n) => n.id === noteId);
  const noteText = note ? noteToText(note) : "";
  // what is sent when the source is text: the pasted text, or the note
  const sourceText = (source === "text" ? text : noteText).trim();
  const textBad = source !== "doc" && (sourceText.length < AI_TEXT_MIN || sourceText.length > AI_TEXT_MAX);
  const ready = source === "doc" ? !!doc : !textBad;
  const left = Math.max(0, status.deck.limit - status.deck.used);
  const paged = source === "doc" && doc ? ["PDF", "PPTX"].includes(doc.ext.toUpperCase()) : false;
  const pages = paged && from && to ? { from: Number(from), to: Number(to) } : undefined;
  const pagesBad = paged && ((from !== "" && to === "") || (from === "" && to !== "") || (pages !== undefined && (!(pages.from >= 1) || !(pages.to >= pages.from))));

  const sourceName = source === "doc" ? (doc?.name ?? "") : source === "note" ? (note?.title.trim() || "Ghi chú") : "Văn bản";
  const start = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (!status.consent) await giveAiConsentRemote();
      const input: StartInput =
        source === "doc"
          ? { documentId: doc!.id, kind, count, ...(focus.trim() ? { focus: focus.trim() } : {}), ...(pages ? { pages } : {}) }
          : { text: sourceText, name: sourceName.slice(0, 80), kind, count, ...(focus.trim() ? { focus: focus.trim() } : {}) };
      const { job } = await startDeckJobRemote(input);
      setStep({ name: "working" });
      onStatus();
      const outcome = await waitForJob(job.id, stopped.current);
      if (!outcome) return;
      setStep(outcome.kind === "done" ? { name: "review", draft: outcome.draft, subjectId: source === "doc" ? doc!.subjectId : subjectId } : { name: "failed", message: outcome.message });
      onStatus();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : AI_COPY.failed);
      onStatus();
    } finally {
      setBusy(false);
    }
  };

  if (step.name === "working") {
    return (
      <DialogContent aria-describedby="ai-working" className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="m-0 text-xl font-extrabold">{AI_COPY.workingTitle}</DialogTitle>
          <DialogCloseButton className="size-11" />
        </div>
        <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
          <span aria-hidden="true" className="size-9 animate-spin rounded-full border-[3px] border-track border-t-accent motion-reduce:animate-none" />
          <p id="ai-working" className="m-0 text-[15px] font-bold">
            {AI_COPY.working(source === "doc" ? sourceName : "")}
          </p>
          <p className="m-0 max-w-[340px] text-[13px] leading-normal text-muted">{AI_COPY.workingNote}</p>
        </div>
      </DialogContent>
    );
  }

  if (step.name === "failed") {
    return (
      <DialogContent aria-describedby="ai-failed" className="w-[min(480px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle className="m-0 text-xl font-extrabold">{AI_COPY.failedTitle}</DialogTitle>
          <DialogCloseButton className="size-11" />
        </div>
        <p id="ai-failed" role="alert" className="m-0 rounded-[14px] border border-danger-line px-3.5 py-3 text-sm leading-normal text-danger">
          {step.message}
        </p>
        <Button variant="primary" className="min-h-12 text-[15px]" onClick={() => setStep({ name: "form" })}>
          {AI_COPY.tryAgain}
        </Button>
      </DialogContent>
    );
  }

  if (step.name === "review") {
    return <Review draft={step.draft} subjectId={step.subjectId} today={today} onBack={() => setStep({ name: "form" })} onSave={(deck) => (addDeck(deck), notify(AI_COPY.saved(deck.items.length)), onCreated(deck))} />;
  }

  return (
    <DialogContent aria-describedby="lr-gen-note" className="w-[min(500px,calc(100%-32px))] gap-4 p-[22px_22px_24px]">
      <div className="flex items-center justify-between gap-3">
        <DialogTitle className="m-0 text-xl font-extrabold">Tạo bộ thẻ bằng AI</DialogTitle>
        <DialogCloseButton className="size-11" />
      </div>

      <div role="group" aria-label="Nguồn" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Nguồn</span>
        <div className="flex flex-wrap gap-1.5">
          {([["doc", "Tài liệu"], ["text", "Văn bản"], ["note", "Ghi chú"]] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={source === k} disabled={busy} className={CHOICE} onClick={() => setSource(k)}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {source === "doc" && (
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          Tài liệu
          <select value={chosen} disabled={busy} onChange={(e) => setChosen(e.target.value)} className={FIELD}>
            {usable.length === 0 && <option value="">{AI_COPY.noFileDocs}</option>}
            {usable.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} ({byId(d.subjectId)?.name ?? SUBJECT_COPY.noSubject})
              </option>
            ))}
          </select>
        </label>
      )}

      {source === "text" && (
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          {AI_COPY.textLabel}
          <textarea value={text} maxLength={AI_TEXT_MAX + 1000} disabled={busy} rows={7} onChange={(e) => setText(e.target.value)} placeholder={AI_COPY.textHint} className={cn(FIELD, "min-h-[150px] resize-y py-2.5 leading-normal")} />
          <span className={cn("text-xs font-normal", text.trim().length > AI_TEXT_MAX ? "text-danger" : "text-muted")}>{AI_COPY.textCount(text.trim().length, AI_TEXT_MIN, AI_TEXT_MAX)}</span>
        </label>
      )}

      {source === "note" && (
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          Ghi chú
          <select value={noteId} disabled={busy} onChange={(e) => setNoteId(e.target.value)} className={FIELD}>
            {myNotes.length === 0 && <option value="">{AI_COPY.noNotes}</option>}
            {myNotes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.title.trim() || "Ghi chú chưa có tên"}
              </option>
            ))}
          </select>
          {note && <span className={cn("text-xs font-normal", noteText.length > AI_TEXT_MAX ? "text-danger" : "text-muted")}>{AI_COPY.textCount(noteText.length, AI_TEXT_MIN, AI_TEXT_MAX)}</span>}
        </label>
      )}

      {source !== "doc" && (
        <label className="flex flex-col gap-1.5 text-[13px] font-bold">
          {LEARN_COPY.subject}
          <select value={subjectId ?? ""} disabled={busy} onChange={(e) => setSubjectId(e.target.value || null)} className={FIELD}>
            <option value="">{SUBJECT_COPY.noSubject}</option>
            {active.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      <div role="group" aria-label="Loại bộ thẻ" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Loại</span>
        <div className="flex flex-wrap gap-1.5">
          {(["cards", "quiz"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} disabled={busy} className={CHOICE} onClick={() => setKind(k)}>
              {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Số lượng" className="flex flex-col gap-1.5">
        <span className="text-[13px] font-bold">Số lượng</span>
        <div className="flex flex-wrap gap-1.5">
          {AI_COUNTS.map((n) => (
            <button key={n} type="button" aria-pressed={count === n} disabled={busy} className={cn(CHOICE, "min-w-14 px-3.5")} onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        <span>
          {AI_COPY.focusLabel} <span className="font-normal text-muted">{AI_COPY.optional}</span>
        </span>
        <input value={focus} maxLength={AI_FOCUS_MAX} disabled={busy} onChange={(e) => setFocus(e.target.value)} placeholder={AI_COPY.focusHint} className={FIELD} />
      </label>

      {paged && (
        <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
          <legend className="mb-1.5 p-0 text-[13px] font-bold">
            {AI_COPY.pagesLabel} <span className="font-normal text-muted">{AI_COPY.optional}</span>
          </legend>
          <div className="flex items-center gap-2 text-sm">
            <input aria-label="Từ trang" inputMode="numeric" value={from} disabled={busy} onChange={(e) => setFrom(e.target.value.replace(/\D/g, "").slice(0, 4))} className={cn(FIELD, "w-24")} />
            <span aria-hidden="true">đến</span>
            <input aria-label="Đến trang" inputMode="numeric" value={to} disabled={busy} onChange={(e) => setTo(e.target.value.replace(/\D/g, "").slice(0, 4))} className={cn(FIELD, "w-24")} />
          </div>
          {pagesBad && <span role="alert" className="text-[13px] text-danger">{AI_COPY.pagesBad}</span>}
        </fieldset>
      )}

      {!status.consent && (
        <label className="flex items-start gap-2.5 rounded-[14px] border border-card-line bg-card px-3.5 py-3 text-[13px] leading-normal">
          <input type="checkbox" checked={agreed} disabled={busy} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-[var(--accent)]" />
          <span>
            {AI_COPY.consent(status.provider)}{" "}
            <Link href="/privacy" target="_blank" className="font-bold">
              Chính sách quyền riêng tư
            </Link>
            .
          </span>
        </label>
      )}

      {error && (
        <p role="alert" className="m-0 rounded-[14px] border border-danger-line px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}
      <p id="lr-gen-note" className="m-0 text-[13px] leading-normal text-muted">
        {AI_COPY.left(left, status.deck.limit)} {source === "doc" ? AI_COPY.note(status.maxBytes / 1024 / 1024) : AI_COPY.noteText}
      </p>
      <Button variant="primary" className="min-h-12 text-[15px]" disabled={busy || !ready || left === 0 || pagesBad || (!status.consent && !agreed)} onClick={start}>
        {busy ? "Đang gửi…" : left === 0 ? AI_COPY.noneLeft : AI_COPY.create}
      </Button>
    </DialogContent>
  );
}

/** What came back: every item with a tick to keep it, a way to change its words, and "Lưu". */
function Review({ draft, subjectId, today, onBack, onSave }: { draft: DeckDraft; subjectId: string | null; today: number; onBack: () => void; onSave: (deck: Deck) => void }) {
  const [title, setTitle] = useState(draft.title);
  const [rows, setRows] = useState<Row[]>(() => draft.items.map((it, i) => ({ id: String(i), keep: true, ...it })));
  const [editing, setEditing] = useState<string | null>(null);
  const kept = rows.filter((r) => r.keep && r.q.trim() && r.a.trim());
  const patch = (id: string, p: Partial<Row>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...p } : r)));

  const save = () => {
    const deckId = crypto.randomUUID();
    const items: LearnItem[] = kept.map((r) => {
      const ex = [r.ex, r.src ? `Nguồn: ${r.src}` : ""].filter(Boolean).join(" · ");
      return { id: crypto.randomUUID(), q: r.q.trim(), a: r.a.trim(), ...(r.opts ? { opts: r.opts, ans: r.ans } : {}), ...(ex ? { ex } : {}), ease: START_EASE, ivl: 0, dueDay: today };
    });
    onSave({ id: deckId, subjectId, title: title.trim() || draft.title, kind: draft.kind, lastAt: 0, items });
  };

  return (
    <DialogContent aria-describedby="ai-review-note" className="flex max-h-[min(88dvh,760px)] w-[min(620px,calc(100%-32px))] flex-col gap-3.5 overflow-hidden p-[22px_22px_24px]">
      <div className="flex items-center justify-between gap-3">
        <DialogTitle className="m-0 text-xl font-extrabold">{AI_COPY.reviewTitle}</DialogTitle>
        <DialogCloseButton className="size-11" />
      </div>
      <p id="ai-review-note" className="m-0 text-[13px] leading-normal text-muted">
        {AI_COPY.reviewNote}
      </p>
      <label className="flex flex-col gap-1.5 text-[13px] font-bold">
        Tên bộ thẻ
        <input value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} className={FIELD} />
      </label>
      <ul className="m-0 flex min-h-0 flex-1 shrink! list-none flex-col gap-2 overflow-y-auto p-0" aria-label="Các mục AI đã tạo">
        {rows.map((r, i) => (
          <li key={r.id} className={cn("rounded-[14px] border border-card-line bg-card p-3", !r.keep && "opacity-55")}>
            <div className="flex items-start gap-2.5">
              <input type="checkbox" aria-label={`Giữ mục ${i + 1}`} checked={r.keep} onChange={(e) => patch(r.id, { keep: e.target.checked })} className="mt-1 size-4 shrink-0 accent-[var(--accent)]" />
              <div className="min-w-0 flex-1 text-sm leading-normal">
                {editing === r.id ? (
                  <div className="flex flex-col gap-2">
                    <textarea aria-label={`Câu hỏi ${i + 1}`} value={r.q} maxLength={300} rows={2} onChange={(e) => patch(r.id, { q: e.target.value })} className={cn(FIELD, "py-2")} />
                    {!r.opts && <textarea aria-label={`Đáp án ${i + 1}`} value={r.a} maxLength={600} rows={2} onChange={(e) => patch(r.id, { a: e.target.value })} className={cn(FIELD, "py-2")} />}
                    <Button variant="primary" size="sm" className="self-start" onClick={() => setEditing(null)}>
                      Xong
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="font-bold">{r.q}</div>
                    {r.opts ? (
                      <ol className="m-0 mt-1 list-[upper-alpha] pl-5">
                        {r.opts.map((o, k) => (
                          <li key={k} className={k === r.ans ? "font-bold text-live dark:text-focus" : "text-muted"}>
                            {o}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <div className="mt-0.5 text-muted">{r.a}</div>
                    )}
                    {(r.ex || r.src) && <div className="mt-1 text-xs text-muted">{[r.ex, r.src ? `Nguồn: ${r.src}` : ""].filter(Boolean).join(" · ")}</div>}
                  </>
                )}
              </div>
              {editing !== r.id && (
                <button type="button" onClick={() => setEditing(r.id)} className="min-h-9 shrink-0 cursor-pointer rounded-full border-0 bg-transparent px-2.5 text-[13px] font-bold text-accent hover:bg-hover dark:text-focus">
                  Sửa
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" className="min-h-12 flex-1 text-[15px]" disabled={kept.length === 0} onClick={save}>
          {AI_COPY.save(kept.length)}
        </Button>
        <Button className="min-h-12" onClick={onBack}>
          {AI_COPY.redo}
        </Button>
      </div>
    </DialogContent>
  );
}
