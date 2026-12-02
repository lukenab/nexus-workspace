"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import { Icon } from "@/components/icon";
import { ImportPanel } from "@/components/learn/import-panel";
import { SubjectField } from "@/components/learn/subject-field";
import { Button } from "@/components/ui/button";
import { PictureField } from "@/components/learn/question-picture";
import { Dialog, DialogCloseButton, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ICONS } from "@/config/icons";
import { IMAGE_COPY } from "@/config/item-image";
import { EDIT_COPY, KIND_LABEL, LEARN_COPY } from "@/config/learn";
import { MULTI_COPY } from "@/config/quiz-multi";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { useItemImageUrls } from "@/hooks/use-item-images";
import { useSubjectList } from "@/hooks/use-subjects";
import { blankRow, buildItems, MAX_OPTIONS, MIN_OPTIONS, rowFromDraft, rowFromItem, rowIsEmpty, type EditRow, type Problem } from "@/lib/deck-edit";
import { ApiClientError } from "@/lib/api/client";
import type { DraftItem, ItemKind } from "@/lib/deck-items";
import { databaseOn } from "@/lib/db-flag";
import { pickedImage, shrinkImage, uploadItemImage } from "@/lib/item-image";
import { cn } from "@/lib/utils";
import { useLearn } from "@/stores/learn-store";
import { useSubjects } from "@/stores/subjects-store";
import { useUi } from "@/stores/ui-store";
import type { Deck } from "@/types/learn";

const MAX_ITEMS = 500;
const FIELD = "min-h-11 w-full rounded-xl border border-card-line bg-card px-3 text-sm text-ink";
const AREA = cn(FIELD, "min-h-[72px] resize-y py-2.5 leading-normal");
/** The note under a question is often a few sentences (the explanation of the answer): it starts three lines high and grows with the text (where the browser knows `field-sizing`), up to half the window, so it needs no scrolling. */
const NOTE_AREA = cn(AREA, "min-h-[96px] max-h-[50dvh] field-sizing-content");
const CHOICE =
  "min-h-11 rounded-pill border border-card-line bg-card px-4 text-sm font-bold text-ink hover:bg-hover aria-pressed:border-selected aria-pressed:bg-selected aria-pressed:text-selected-ink disabled:opacity-60";

export type EditorRequest = { id: number; deckId: string | null } | null;

type Props = {
  request: EditorRequest;
  today: number;
  onClose: () => void;
  /** A deck was saved (made or changed). */
  onSaved: (deck: Deck, created: boolean) => void;
};

/** Writing a deck by hand, as Quizlet's "Tạo bộ thẻ" page does: a name, a list of cards each with a term and a definition (or a question with options), "Nhập" to paste or load many at once, and "Lưu". */
export function DeckEditor({ request, today, onClose, onSaved }: Props) {
  return (
    <Dialog open={request !== null} onOpenChange={(open) => !open && onClose()}>
      {request && <Body key={request.id} deckId={request.deckId} today={today} onClose={onClose} onSaved={onSaved} />}
    </Dialog>
  );
}

function Body({ deckId, today, onClose, onSaved }: { deckId: string | null; today: number; onClose: () => void; onSaved: Props["onSaved"] }) {
  const existing = useLearn((s) => (deckId ? s.decks.find((d) => d.id === deckId) : undefined));
  const addDeck = useLearn((s) => s.addDeck);
  const saveDeck = useLearn((s) => s.saveDeck);
  const notify = useUi((s) => s.notify);
  const { active, byId } = useSubjectList();

  const [kind, setKind] = useState<ItemKind>(existing?.kind ?? "cards");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [subjectId, setSubjectId] = useState<string | null>(existing?.subjectId ?? null);
  const [rows, setRows] = useState<EditRow[]>(() => (existing ? existing.items.map(rowFromItem) : [blankRow("cards"), blankRow("cards"), blankRow("cards")]));
  const [view, setView] = useState<"edit" | "import">("edit");
  const [problems, setProblems] = useState<Problem[]>([]);
  const [titleError, setTitleError] = useState(false);
  const [noteOpen, setNoteOpen] = useState<Set<string>>(new Set());
  // pictures: the rows that are sending one, and the picture of one just sent (shown from the file in this browser, no need to ask the server for its address)
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const previewsRef = useRef(previews);
  useEffect(() => {
    previewsRef.current = previews;
  });
  useEffect(() => () => Object.values(previewsRef.current).forEach((u) => URL.revokeObjectURL(u)), []);
  const urls = useItemImageUrls(rows.map((r) => r.img).filter((x): x is string => !!x && !previews[x]));

  const quiz = kind === "quiz";
  const filled = rows.filter((r) => !rowIsEmpty(r)).length;
  // the kind of a new deck can still change while nothing is written
  const canSwitchKind = !existing && filled === 0;
  const patch = (key: string, p: Partial<EditRow>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...p } : r)));
  const problemOf = (n: number) => problems.find((p) => p.row === n);

  const pickKind = (next: ItemKind) => {
    if (existing || next === kind) return;
    setKind(next);
    setRows(rows.map((r) => (rowIsEmpty(r) ? blankRow(next) : r)));
  };
  const addRow = () => {
    if (rows.length >= MAX_ITEMS) return notify(EDIT_COPY.tooMany(MAX_ITEMS));
    setRows([...rows, blankRow(kind)]);
  };
  const removeRow = (key: string) => setRows(rows.filter((r) => r.key !== key));

  /** Shrinks a picture, sends it and puts it on the question; the question is told so nothing is lost if the person goes on typing meanwhile. */
  const attach = async (key: string, file: Blob) => {
    if (!databaseOn()) return notify(IMAGE_COPY.needsAccount);
    setBusy((b) => new Set(b).add(key));
    try {
      const small = await shrinkImage(file);
      const id = await uploadItemImage(small);
      setPreviews((p) => ({ ...p, [id]: URL.createObjectURL(small) }));
      setRows((rs) => rs.map((r) => (r.key === key ? { ...r, img: id, needsImage: false } : r)));
    } catch (error) {
      notify(error instanceof ApiClientError ? error.message : IMAGE_COPY.unreadable);
    } finally {
      setBusy((b) => {
        const next = new Set(b);
        next.delete(key);
        return next;
      });
    }
  };
  const onPaste = (key: string) => (e: ClipboardEvent) => {
    const file = pickedImage({ files: e.clipboardData.files, items: e.clipboardData.items });
    if (!file) return; // text goes on as usual
    e.preventDefault();
    void attach(key, file);
  };
  const onDrop = (key: string) => (e: DragEvent) => {
    const file = pickedImage({ files: e.dataTransfer.files, items: e.dataTransfer.items });
    if (!file) return;
    e.preventDefault();
    void attach(key, file);
  };

  const applyImport = (importKind: ItemKind, items: DraftItem[], importTitle?: string) => {
    let base = rows;
    if (importKind !== kind) {
      setKind(importKind);
      base = [];
    } else {
      base = rows.filter((r) => !rowIsEmpty(r));
    }
    const room = MAX_ITEMS - base.length;
    if (items.length > room) notify(EDIT_COPY.tooMany(MAX_ITEMS));
    setRows([...base, ...items.slice(0, room).map((d) => rowFromDraft(importKind, d))]);
    if (!title.trim() && importTitle) setTitle(importTitle.slice(0, 200));
    setProblems([]);
    setView("edit");
  };

  const save = () => {
    const missingTitle = title.trim() === "";
    const { items, problems: found } = buildItems(kind, rows, today);
    setTitleError(missingTitle);
    setProblems(found);
    if (missingTitle || found.length > 0) return;
    if (items.length === 0) {
      setProblems([{ row: 0, message: EDIT_COPY.noItems }]);
      return;
    }
    const name = title.trim().slice(0, 200);
    if (existing) {
      saveDeck(existing.id, { title: name, subjectId, items });
      notify(EDIT_COPY.saved(name));
      onSaved({ ...existing, title: name, subjectId, items }, false);
    } else {
      const deck: Deck = { id: crypto.randomUUID(), subjectId, title: name, kind, lastAt: 0, items };
      addDeck(deck);
      notify(EDIT_COPY.saved(name));
      onSaved(deck, true);
    }
  };

  const word = quiz ? "câu" : "thẻ";

  return (
    <DialogContent aria-describedby={undefined} className="flex max-h-[min(92dvh,920px)] w-[min(860px,calc(100%-32px))] flex-col gap-0 overflow-hidden p-0">
      <div className="flex shrink-0 items-center justify-between gap-3 px-6 pt-5 pb-3">
        <DialogTitle className="m-0 text-xl font-extrabold">{existing ? EDIT_COPY.editTitle : EDIT_COPY.newTitle}</DialogTitle>
        <DialogCloseButton className="size-11" />
      </div>

      <div className="flex min-h-0 flex-1 shrink! flex-col gap-5 overflow-y-auto px-6 pb-4">
        {view === "import" ? (
          <ImportPanel kind={kind} canSwitchKind={canSwitchKind} onApply={applyImport} onBack={() => setView("edit")} notify={notify} />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,14rem)]">
              <label className="flex flex-col gap-1.5 text-[13px] font-bold">
                {EDIT_COPY.name}
                <input value={title} maxLength={200} autoFocus={!existing} aria-invalid={titleError} onChange={(e) => (setTitle(e.target.value), setTitleError(false))} placeholder={EDIT_COPY.namePlaceholder} className={cn(FIELD, titleError && "border-danger")} />
                {titleError && <span role="alert" className="text-[13px] font-normal text-danger">{EDIT_COPY.nameMissing}</span>}
              </label>
              <div className="flex flex-col gap-1.5 text-[13px] font-bold">
                {LEARN_COPY.subject}
                <SubjectField
                  label={LEARN_COPY.subject}
                  value={subjectId}
                  subjects={[...active, ...(subjectId && !active.some((s) => s.id === subjectId) && byId(subjectId) ? [byId(subjectId)!] : [])]}
                  onChange={setSubjectId}
                  onCreate={(name) => {
                    const made = useSubjects.getState().create(name);
                    if (made.ok) notify(SUBJECT_MESSAGES.created(made.subject.name));
                    return made;
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="group" aria-label={EDIT_COPY.kind} className="flex flex-wrap items-center gap-1.5">
                {(["cards", "quiz"] as const).map((k) => (
                  <button key={k} type="button" aria-pressed={kind === k} disabled={!!existing || (!canSwitchKind && kind !== k)} title={existing ? EDIT_COPY.kindFixed : undefined} className={CHOICE} onClick={() => pickKind(k)}>
                    {KIND_LABEL[k]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => setView("import")}>
                  {EDIT_COPY.import}
                </Button>
              </div>
            </div>

            <p className="m-0 text-[13px] font-bold text-muted" aria-live="polite">
              {EDIT_COPY.count(filled, quiz)}
            </p>

            <ol aria-label="Các mục của bộ thẻ" className="m-0 flex list-none flex-col gap-3 p-0">
              {rows.map((r, i) => {
                const n = i + 1;
                const problem = problemOf(n);
                const showNote = r.ex !== "" || noteOpen.has(r.key);
                return (
                  <li
                    key={r.key}
                    className={cn("rounded-[16px] border bg-card p-3.5", problem ? "border-danger" : "border-card-line")}
                    onPaste={quiz ? onPaste(r.key) : undefined}
                    onDragOver={quiz ? (e) => e.dataTransfer.types.includes("Files") && e.preventDefault() : undefined}
                    onDrop={quiz ? onDrop(r.key) : undefined}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-sm font-extrabold text-muted tabular-nums">{n}</span>
                      <button type="button" aria-label={EDIT_COPY.removeRow(n)} title={EDIT_COPY.removeRow(n)} onClick={() => removeRow(r.key)} className="grid size-9 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-danger">
                        <Icon d={ICONS.trash} size={18} />
                      </button>
                    </div>
                    {quiz ? (
                      <div className="flex flex-col gap-2.5">
                        <textarea aria-label={`${EDIT_COPY.question} ${n}`} placeholder={EDIT_COPY.question} value={r.q} rows={2} onChange={(e) => patch(r.key, { q: e.target.value })} className={AREA} />
                        <PictureField
                          n={n}
                          hasImage={!!r.img}
                          src={r.img ? (previews[r.img] ?? urls[r.img]) : undefined}
                          needsImage={!!r.needsImage}
                          busy={busy.has(r.key)}
                          onFile={(file) => void attach(r.key, file)}
                          onRemove={() => (patch(r.key, { img: undefined }), notify(IMAGE_COPY.removed))}
                        />
                        <label className="flex min-h-9 cursor-pointer items-center gap-2 self-start text-[13px] font-bold">
                          <input
                            type="checkbox"
                            aria-label={`${MULTI_COPY.toggle} (mục ${n})`}
                            checked={r.multi !== null}
                            onChange={(e) => patch(r.key, e.target.checked ? { multi: [r.ans] } : { multi: null, ans: r.multi?.[0] ?? 0 })}
                            className="size-4 accent-[var(--accent)]"
                          />
                          {MULTI_COPY.toggle}
                        </label>
                        <ul className="m-0 flex list-none flex-col gap-2 p-0">
                          {r.opts.map((o, k) => (
                            <li key={k} className="flex items-center gap-2">
                              {r.multi ? (
                                <input
                                  type="checkbox"
                                  aria-label={`${EDIT_COPY.rightOption(k + 1)} (mục ${n})`}
                                  checked={r.multi.includes(k)}
                                  onChange={() => patch(r.key, { multi: r.multi!.includes(k) ? r.multi!.filter((x) => x !== k) : [...r.multi!, k].sort((a, b) => a - b) })}
                                  className="size-5 shrink-0 accent-[var(--accent)]"
                                />
                              ) : (
                                <input type="radio" name={`right-${r.key}`} aria-label={`${EDIT_COPY.rightOption(k + 1)} (mục ${n})`} checked={r.ans === k} onChange={() => patch(r.key, { ans: k })} className="size-5 shrink-0 accent-[var(--accent)]" />
                              )}
                              <input aria-label={`${EDIT_COPY.option(k + 1)} (mục ${n})`} placeholder={EDIT_COPY.option(k + 1)} value={o} onChange={(e) => patch(r.key, { opts: r.opts.map((x, j) => (j === k ? e.target.value : x)) })} className={FIELD} />
                              {r.opts.length > MIN_OPTIONS && (
                                <button
                                  type="button"
                                  aria-label={`${EDIT_COPY.removeOption(k + 1)} (mục ${n})`}
                                  onClick={() => patch(r.key, { opts: r.opts.filter((_, j) => j !== k), ans: r.ans === k ? 0 : r.ans > k ? r.ans - 1 : r.ans, ...(r.multi ? { multi: r.multi.filter((x) => x !== k).map((x) => (x > k ? x - 1 : x)) } : {}) })}
                                  className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:bg-hover hover:text-ink"
                                >
                                  <Icon d={ICONS.minus} size={16} />
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                        {r.opts.length < MAX_OPTIONS && (
                          <button type="button" onClick={() => patch(r.key, { opts: [...r.opts, ""] })} className="self-start cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-accent dark:text-focus">
                            {EDIT_COPY.addOption}
                          </button>
                        )}
                        <textarea aria-label={`${EDIT_COPY.note} (mục ${n})`} placeholder={EDIT_COPY.note} value={r.ex} rows={3} onChange={(e) => patch(r.key, { ex: e.target.value })} className={NOTE_AREA} />
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2.5">
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          <textarea aria-label={`${EDIT_COPY.term} ${n}`} placeholder={EDIT_COPY.term} value={r.q} rows={2} onChange={(e) => patch(r.key, { q: e.target.value })} className={AREA} />
                          <textarea aria-label={`${EDIT_COPY.definition} ${n}`} placeholder={EDIT_COPY.definition} value={r.a} rows={2} onChange={(e) => patch(r.key, { a: e.target.value })} className={AREA} />
                        </div>
                        {showNote ? (
                          <textarea aria-label={`${EDIT_COPY.note} (mục ${n})`} placeholder={EDIT_COPY.note} value={r.ex} rows={3} onChange={(e) => patch(r.key, { ex: e.target.value })} className={NOTE_AREA} />
                        ) : (
                          <button type="button" onClick={() => setNoteOpen(new Set(noteOpen).add(r.key))} className="self-start cursor-pointer border-0 bg-transparent p-0 text-[13px] font-bold text-accent dark:text-focus">
                            {EDIT_COPY.addNote}
                          </button>
                        )}
                      </div>
                    )}
                    {problem && (
                      <p role="alert" className="mt-2 mb-0 text-[13px] text-danger">
                        {problem.message}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
            <Button className="min-h-12 border-dashed" onClick={addRow}>
              {quiz ? EDIT_COPY.addQuestion : EDIT_COPY.addCard}
            </Button>
          </>
        )}
      </div>

      {view === "edit" && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-card-line px-6 py-3.5">
          {problems.some((p) => p.row === 0) && (
            <p role="alert" className="m-0 mr-auto text-[13px] text-danger">
              {problems.find((p) => p.row === 0)?.message}
            </p>
          )}
          {problems.some((p) => p.row > 0) && (
            <p role="alert" className="m-0 mr-auto text-[13px] text-danger">
              {problems.length > 1 ? `Có ${problems.length} ${word} cần sửa trước khi lưu.` : "Có 1 mục cần sửa trước khi lưu."}
            </p>
          )}
          <Button onClick={onClose}>{EDIT_COPY.cancel}</Button>
          <Button variant="primary" className="min-h-12 px-6 text-[15px]" onClick={save}>
            {EDIT_COPY.save}
          </Button>
        </div>
      )}
    </DialogContent>
  );
}
