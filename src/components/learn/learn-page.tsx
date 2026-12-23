"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { DeckEditor, type EditorRequest } from "@/components/learn/deck-editor";
import { ModeDialog, type ModeRequest } from "@/components/learn/mode-dialog";
import { FlashResumeDialog, type FlashResume } from "@/components/learn/flash-resume-dialog";
import { QuizOptionsDialog, type QuizRequest } from "@/components/learn/quiz-options-dialog";
import { DecksTab } from "@/components/learn/decks-tab";
import { MergeDialog } from "@/components/learn/merge-dialog";
import { RemoveDocDialog } from "@/components/learn/remove-doc-dialog";
import { DocsTab } from "@/components/learn/docs-tab";
import { ProgressTab } from "@/components/learn/progress-tab";
import { ReviewSession, type Session } from "@/components/learn/review-session";
import { ReviewTab } from "@/components/learn/review-tab";
import { SubjectSelect } from "@/components/learn/subject-select";
import { ALL_SUBJECTS, LEARN_COPY, LEARN_TABS, MERGE_COPY } from "@/config/learn";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { useDayLimits } from "@/hooks/use-day-limits";
import { useLearnView } from "@/hooks/use-learn-view";
import { DOCUMENT_ACCEPT, openDocument, removeDocument, uploadDocument } from "@/lib/documents-upload";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { useSubjects } from "@/stores/subjects-store";
import { buildChoices, buildQueue, canChoose, doneToday, isHard, planDay } from "@/lib/learn";
import { quizScope, type QuizOptions } from "@/lib/quiz-options";
import type { QuizRun } from "@/lib/quiz-run";
import { roundCards, shuffled } from "@/lib/flash-round";
import { unpackFlash } from "@/lib/flash-save";
import { clearProgress, loadProgress } from "@/lib/quiz-progress";
import { isExpired, type SavedRun } from "@/lib/quiz-save";
import { useLearn } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";
import type { Deck, LearnDoc, LearnTab } from "@/types/learn";

/** Học tập: one panel; Ôn tập, Bộ thẻ, Tài liệu and Tiến độ are tabs, and the subject filter applies to all of them. */
export function LearnPage() {
  const { today, decks, docs, log, subjects, byId } = useLearnView();
  const limits = useDayLimits();
  const createSubject = useSubjects((s) => s.create);
  const addDoc = useLearn((s) => s.addDoc);
  const removeDoc = useLearn((s) => s.removeDoc);
  const restartResults = useLearn((s) => s.restartResults);
  const resetDeck = useLearn((s) => s.resetDeck);
  const notify = useUi((s) => s.notify);
  const hasServer = useDatabaseOn();
  const fileInput = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<LearnTab>("review");
  const [subject, setSubject] = useState(ALL_SUBJECTS);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [removing, setRemoving] = useState<LearnDoc | null>(null);
  const [editor, setEditor] = useState<EditorRequest>(null);
  const [mode, setMode] = useState<ModeRequest>(null);
  const [quizAsk, setQuizAsk] = useState<QuizRequest>(null);
  const [flashAsk, setFlashAsk] = useState<FlashResume>(null);
  /** "Gộp đề": null = not picking; otherwise the ids ticked, in the order they were ticked. `merging` is the window that shows what comes out. */
  const [picking, setPicking] = useState<string[] | null>(null);
  const [merging, setMerging] = useState<Deck[] | null>(null);
  const runs = useRef(0);
  const tabButtons = useRef<Record<string, HTMLButtonElement | null>>({});

  if (today === null) {
    return (
      <section aria-label={LEARN_COPY.panel} aria-busy="true" className="lr-panel">
        <p className="m-0 px-6 py-12 text-center text-[15px] text-muted">{LEARN_COPY.loading}</p>
      </section>
    );
  }

  // A subject that is no longer in the data (for example after the saved data changed) falls back to all.
  const activeSubject = subject === ALL_SUBJECTS || subjects.some((s) => s.id === subject) ? subject : ALL_SUBJECTS;

  const selectTab = (next: LearnTab) => {
    setSubjectOpen(false);
    setPicking(null);
    setTab(next);
  };
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = LEARN_TABS.findIndex((t) => t.id === tab);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? LEARN_TABS.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = LEARN_TABS[(to + LEARN_TABS.length) % LEARN_TABS.length].id;
    selectTab(next);
    tabButtons.current[next]?.focus();
  };

  const startSession = (title: string, queue: ReturnType<typeof buildQueue>, choices?: Session["choices"], quiz?: Session["quiz"], flash?: Session["flash"]) => {
    if (queue.length === 0) return;
    runs.current += 1;
    setSession({ id: runs.current, title, queue, ...(choices ? { choices } : {}), ...(quiz ? { quiz } : {}), ...(flash ? { flash } : {}) });
  };
  /** Asks how to go through a round of multiple choice on a deck (quick or spaced, and a few options), then starts it. */
  const askQuiz = (deck: Deck, review = false) => {
    runs.current += 1;
    setQuizAsk({ id: runs.current, deck, review });
  };
  /**
   * A round of multiple choice on one deck: for a deck of cards every card is asked with its own answer among three of the others (or the
   * other way round); a deck written as a quiz has its own options.
   */
  const onQuiz = ({ deck, review }: NonNullable<QuizRequest>, options: QuizOptions, only?: Set<string>) => {
    const made = deck.kind === "cards" ? buildChoices(deck, Math.random, options.reverse) : null;
    const keyed = made ? Object.fromEntries(Object.entries(made).map(([itemId, c]) => [`${deck.id}/${itemId}`, c])) : undefined;
    let queue = buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId: deck.id, all: only ? true : !review }).filter((e) => {
      const item = deck.items.find((i) => i.id === e.itemId);
      if (only && !only.has(e.itemId)) return false;
      return item !== undefined && (keyed ? `${e.deckId}/${e.itemId}` in keyed : Boolean(item.opts)) && (only || !options.hardOnly || isHard(item));
    });
    if (options.shuffle) {
      queue = [...queue];
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[j]] = [queue[j], queue[i]];
      }
    }
    setQuizAsk(null);
    startSession(deck.title, queue, keyed, { mode: options.mode, reshuffle: deck.kind === "cards", deckId: deck.id, review, options, scope: quizScope({ review, hardOnly: options.hardOnly, retry: only !== undefined }) });
  };
  /** Goes on with a round left half way (checked against the deck as it is now by the window that offers it). */
  const onResume = ({ deck, review }: NonNullable<QuizRequest>, run: QuizRun, saved: SavedRun) => {
    setQuizAsk(null);
    const queue = run.slots.map((s) => ({ deckId: s.deckId, itemId: s.itemId }));
    startSession(deck.title, queue, undefined, { mode: run.mode, reshuffle: run.reshuffle, deckId: deck.id, review, options: { ...saved.options, mode: run.mode }, scope: saved.scope ?? quizScope({ review, hardOnly: saved.options.hardOnly }), resume: run });
  };
  /** "Ôn lại các câu sai": a new round, the same way as the one that ended, with only the cards that were answered wrongly. */
  const retryWrong = (from: Session, itemIds: string[]) => {
    const quiz = from.quiz;
    const deck = quiz && decks.find((d) => d.id === quiz.deckId);
    if (!quiz || !deck) return;
    onQuiz({ id: 0, deck, review: false }, quiz.options, new Set(itemIds));
  };
  /** "Học" or "Ôn" on a deck: a deck that can be studied both ways asks how; one that can only be studied one way goes straight in. */
  const onStartDeck = (deck: Deck | null, review: boolean) => {
    if (deck && canChoose(deck)) {
      runs.current += 1;
      setMode({ id: runs.current, deck, review });
      return;
    }
    onStart(deck, review);
  };
  const openEditor = (deckId: string | null) => {
    runs.current += 1;
    setEditor({ id: runs.current, deckId });
  };
  const onSaved = (deck: Deck, created: boolean) => {
    setEditor(null);
    if (created && activeSubject !== ALL_SUBJECTS && activeSubject !== deck.subjectId) setSubject(deck.subjectId ?? ALL_SUBJECTS);
    selectTab("decks");
  };
  /** `deck` null = everything due in the chosen subject; `review` false = go through a whole deck ahead of time. */
  const onStart = (deck: Deck | null, review: boolean) => {
    if (!deck) {
      startSession(activeSubject === ALL_SUBJECTS ? LEARN_COPY.today : `${LEARN_COPY.today} · ${activeSubject}`, planDay(decks, today, { subject: activeSubject, limits, done: doneToday(log, today) }).queue);
      return;
    }
    // a deck written as a quiz is multiple choice only: it asks how to go through it, like the multiple choice of a deck of cards
    if (deck.kind === "quiz") {
      askQuiz(deck, review);
      return;
    }
    startCards(deck, review);
  };
  /**
   * A round of flashcards on one deck. When one was left half way (here or on another device) the person is asked whether to go on or start
   * over (lib/flash-save.ts); a round that is too old, or whose cards are all gone, is let go.
   */
  const startCards = (deck: Deck, review: boolean) => {
    const fresh = () => startSession(deck.title, buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId: deck.id, all: !review }), undefined, undefined, { deckId: deck.id, review });
    void loadProgress(deck.id, "cards").then((saved) => {
      const ids = new Set(deck.items.map((i) => i.id));
      const run = saved ? unpackFlash(saved, (id) => ids.has(id)) : null;
      if (saved && run && !isExpired(saved)) {
        runs.current += 1;
        // the round stays what it was ("Ôn" or "Học"), whichever button was pressed now
        setFlashAsk({ id: runs.current, deck, review: saved.review, run });
        return;
      }
      if (saved) void clearProgress(deck.id, "cards");
      fresh();
    });
  };
  const resumeCards = ({ deck, review, run }: NonNullable<FlashResume>) => {
    setFlashAsk(null);
    startSession(deck.title, run.queue, undefined, undefined, { deckId: deck.id, review, resume: run });
  };
  /**
   * A new round of flashcards with the cards of one that is running or was left: each once, in a new order. `part`: only some of them. The bar of the deck
   * starts over only when the round is the whole deck; a part of it, or an "Ôn" round, leaves the bar as it is.
   */
  const newRound = (from: Pick<Session, "title" | "choices" | "flash">, cards: Session["queue"], part: boolean) => {
    const flash = from.flash ? { deckId: from.flash.deckId, review: from.flash.review || part } : undefined;
    if (flash) {
      void clearProgress(flash.deckId, "cards");
      if (!flash.review) restartResults(flash.deckId);
    }
    startSession(from.title, shuffled(cards), from.choices, undefined, flash);
  };
  const restartCards = ({ deck, review, run }: NonNullable<FlashResume>) => {
    setFlashAsk(null);
    newRound({ title: deck.title, flash: { deckId: deck.id, review } }, roundCards(run.queue), false);
  };
  /** "Đặt lại tiến độ cả bộ" from inside a round: every card is new again, the saved rounds are forgotten, and a round on the whole deck starts. */
  const resetFromRound = (deckId: string) => {
    const deck = decks.find((d) => d.id === deckId);
    if (!deck) return;
    resetDeck(deckId, today);
    void clearProgress(deckId, "cards");
    void clearProgress(deckId, "quiz");
    startSession(deck.title, buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId, all: true }), undefined, undefined, { deckId, review: false });
  };

  /** With a server the person picks a real file; the file goes to the private bucket (lib/documents-upload.ts). */
  const onAddDoc = () => {
    if (hasServer) {
      fileInput.current?.click();
      return;
    }
    const n = docs.filter((d) => d.name.startsWith("Tài liệu mới")).length + 1;
    addDoc({
      id: `f${Date.now().toString(36)}`,
      name: `Tài liệu mới ${n}.pdf`,
      // With "Tất cả môn" the first subject that is not archived (none when there is no subject yet).
      subjectId: activeSubject !== ALL_SUBJECTS ? activeSubject : (subjects[0]?.id ?? null),
      ext: "PDF",
      addedAt: Date.now(),
    });
    notify(LEARN_COPY.docAdded);
  };
  const onFilePicked = async (file: File | undefined) => {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    notify(LEARN_COPY.docUploading(file.name));
    try {
      addDoc(await uploadDocument(file, activeSubject !== ALL_SUBJECTS ? activeSubject : (subjects[0]?.id ?? null)));
      notify(LEARN_COPY.docUploaded(file.name));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Không tải được tệp lên.");
    }
  };
  const onOpenDoc = (doc: LearnDoc) => {
    openDocument(doc.id).catch((error: unknown) => notify(error instanceof Error ? error.message : "Không mở được tệp."));
  };
  /** Called by the confirmation: with a server the file is removed there first, so the row never disappears while the file stays. */
  const confirmRemoveDoc = async (doc: LearnDoc) => {
    try {
      if (hasServer) await removeDocument(doc.id);
      removeDoc(doc.id);
      notify(LEARN_COPY.docRemoved(doc.name));
    } catch (error) {
      notify(error instanceof Error ? error.message : "Không xóa được tài liệu.");
    }
    setRemoving(null);
  };
  const onCreateSubject = (name: string) => {
    const result = createSubject(name);
    if (!result.ok) {
      notify(result.error);
      return false;
    }
    setSubject(result.subject.id);
    notify(SUBJECT_MESSAGES.created(result.subject.name));
    return true;
  };

  return (
    <section aria-label={LEARN_COPY.panel} className="lr-panel">
      {subjectOpen && <div aria-hidden="true" className="lr-overlay" onClick={() => setSubjectOpen(false)} />}

      <div className="lr-head">
        <div role="tablist" aria-label={LEARN_COPY.tabs} className="lr-tabs" onKeyDown={onTabKey}>
          {LEARN_TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                tabButtons.current[t.id] = el;
              }}
              id={`lr-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls={`lr-panel-${t.id}`}
              tabIndex={tab === t.id ? 0 : -1}
              className="lr-tab"
              onClick={() => selectTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="lr-tools">
          <SubjectSelect subjects={subjects} value={activeSubject} onChange={(v) => (setSubject(v), setPicking(null))} onCreate={onCreateSubject} open={subjectOpen} onOpenChange={setSubjectOpen} />
          {tab === "decks" && decks.length >= 2 && (
            <button type="button" className="lr-ghost" aria-pressed={picking !== null} onClick={() => setPicking(picking === null ? [] : null)}>
              {picking === null ? MERGE_COPY.button : MERGE_COPY.done}
            </button>
          )}
          <button type="button" className="lr-ghost" onClick={() => openEditor(null)}>
            {LEARN_COPY.newDeck}
          </button>
        </div>
      </div>

      <div role="tabpanel" id={`lr-panel-${tab}`} aria-labelledby={`lr-tab-${tab}`}>
        {tab === "review" && <ReviewTab decks={decks} today={today} byId={byId} subject={activeSubject} limits={limits} done={doneToday(log, today)} onStart={onStartDeck} onEdit={(d) => openEditor(d.id)} onSeeAll={() => selectTab("decks")} />}
        {tab === "decks" && (
          <DecksTab
            decks={decks}
            today={today}
            byId={byId}
            subject={activeSubject}
            onStart={onStartDeck}
            onEdit={(d) => openEditor(d.id)}
            merge={
              picking === null
                ? null
                : {
                    picked: picking,
                    onToggle: (id) => setPicking((cur) => (cur === null ? cur : cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])),
                    onCancel: () => setPicking(null),
                    onGo: () => setMerging(picking.flatMap((id) => decks.find((d) => d.id === id) ?? [])),
                  }
            }
          />
        )}
        {tab === "docs" && <DocsTab docs={docs} byId={byId} subject={activeSubject} today={today} onAdd={onAddDoc} onOpen={onOpenDoc} onRemove={setRemoving} />}
        {tab === "progress" && <ProgressTab decks={decks} log={log} today={today} subjects={subjects} subject={activeSubject} />}
      </div>

      <input ref={fileInput} type="file" hidden accept={DOCUMENT_ACCEPT} aria-label="Chọn tài liệu" onChange={(e) => void onFilePicked(e.target.files?.[0])} />
      {!hasServer && <p className="m-0 px-[22px] pb-4 text-xs text-muted">{LEARN_COPY.previewNote}</p>}

      <RemoveDocDialog doc={removing} onCancel={() => setRemoving(null)} onConfirm={confirmRemoveDoc} />
      <ReviewSession session={session} today={today} onClose={() => setSession(null)} onRetry={retryWrong} onRestart={newRound} onReset={resetFromRound} />
      <FlashResumeDialog request={flashAsk} onClose={() => setFlashAsk(null)} onResume={resumeCards} onRestart={restartCards} />
      <QuizOptionsDialog request={quizAsk} decks={decks} today={today} onClose={() => setQuizAsk(null)} onStart={onQuiz} onResume={onResume} />
      <ModeDialog
        request={mode}
        onClose={() => setMode(null)}
        onFlashcard={(deck, review) => (setMode(null), onStart(deck, review))}
        onQuiz={(deck, review) => (setMode(null), askQuiz(deck, review))}
      />
      <MergeDialog decks={merging} today={today} onClose={() => setMerging(null)} onMerged={() => (setMerging(null), setPicking(null))} />
      <DeckEditor
        request={editor}
        today={today}
        onClose={() => setEditor(null)}
        onSaved={onSaved}
      />
    </section>
  );
}
