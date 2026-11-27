"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { CreateDeckDialog } from "@/components/learn/create-deck-dialog";
import { DeckEditor, type EditorRequest } from "@/components/learn/deck-editor";
import { DecksTab } from "@/components/learn/decks-tab";
import { RemoveDocDialog } from "@/components/learn/remove-doc-dialog";
import { DocsTab } from "@/components/learn/docs-tab";
import { ProgressTab } from "@/components/learn/progress-tab";
import { ReviewSession, type Session } from "@/components/learn/review-session";
import { ReviewTab } from "@/components/learn/review-tab";
import { SubjectSelect } from "@/components/learn/subject-select";
import { ALL_SUBJECTS, EDIT_COPY, LEARN_COPY, LEARN_TABS } from "@/config/learn";
import { useAiStatus } from "@/hooks/use-ai-status";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { useLearnView } from "@/hooks/use-learn-view";
import { DOCUMENT_ACCEPT, openDocument, removeDocument, uploadDocument } from "@/lib/documents-upload";
import { SUBJECT_MESSAGES } from "@/config/subjects";
import { useSubjects } from "@/stores/subjects-store";
import { buildChoices, buildQueue } from "@/lib/learn";
import { useLearn } from "@/stores/learn-store";
import { useUi } from "@/stores/ui-store";
import type { Deck, LearnDoc, LearnTab } from "@/types/learn";

/** Học tập: one panel; Ôn tập, Bộ thẻ, Tài liệu and Tiến độ are tabs, and the subject filter applies to all of them. */
export function LearnPage() {
  const { today, decks, docs, log, subjects, byId } = useLearnView();
  const createSubject = useSubjects((s) => s.create);
  const addDoc = useLearn((s) => s.addDoc);
  const removeDoc = useLearn((s) => s.removeDoc);
  const notify = useUi((s) => s.notify);
  const hasServer = useDatabaseOn();
  const ai = useAiStatus();
  const fileInput = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<LearnTab>("review");
  const [subject, setSubject] = useState(ALL_SUBJECTS);
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [removing, setRemoving] = useState<LearnDoc | null>(null);
  const [gen, setGen] = useState<{ id: number; docId: string | null } | null>(null);
  const [editor, setEditor] = useState<EditorRequest>(null);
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

  const startSession = (title: string, queue: ReturnType<typeof buildQueue>, choices?: Session["choices"]) => {
    if (queue.length === 0) return;
    runs.current += 1;
    setSession({ id: runs.current, title, queue, ...(choices ? { choices } : {}) });
  };
  /** A round of multiple choice made from the cards of a deck: every card, asked with its own answer among three of the others. */
  const onQuiz = (deck: Deck) => {
    const made = buildChoices(deck);
    const keyed = Object.fromEntries(Object.entries(made).map(([itemId, c]) => [`${deck.id}/${itemId}`, c]));
    startSession(`${deck.title} · ${EDIT_COPY.quizFromCards.toLowerCase()}`, buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId: deck.id, all: true }).filter((e) => `${e.deckId}/${e.itemId}` in keyed), keyed);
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
      startSession(activeSubject === ALL_SUBJECTS ? LEARN_COPY.today : `${LEARN_COPY.today} · ${activeSubject}`, buildQueue(decks, today, { subject: activeSubject }));
      return;
    }
    startSession(deck.title, buildQueue(decks, today, { subject: ALL_SUBJECTS, deckId: deck.id, all: !review }));
  };

  const openCreate = (docId: string | null = null) => {
    runs.current += 1;
    setGen({ id: runs.current, docId });
  };
  const onCreated = (deck: Deck) => {
    setGen(null);
    if (activeSubject !== ALL_SUBJECTS && activeSubject !== deck.subjectId) setSubject(deck.subjectId ?? ALL_SUBJECTS);
    selectTab("decks");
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
  const makeQuestions = (doc: LearnDoc) => openCreate(doc.id);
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
          <SubjectSelect subjects={subjects} value={activeSubject} onChange={setSubject} onCreate={onCreateSubject} open={subjectOpen} onOpenChange={setSubjectOpen} />
          <button type="button" className="lr-ghost" onClick={() => openEditor(null)}>
            {LEARN_COPY.newDeck}
          </button>
        </div>
      </div>

      <div role="tabpanel" id={`lr-panel-${tab}`} aria-labelledby={`lr-tab-${tab}`}>
        {tab === "review" && <ReviewTab decks={decks} today={today} byId={byId} subject={activeSubject} onStart={onStart} onEdit={(d) => openEditor(d.id)} onQuiz={onQuiz} />}
        {tab === "decks" && <DecksTab decks={decks} today={today} byId={byId} subject={activeSubject} onStart={onStart} onCreate={() => openCreate()} onEdit={(d) => openEditor(d.id)} onQuiz={onQuiz} aiOn={ai.status !== null} />}
        {tab === "docs" && <DocsTab docs={docs} byId={byId} subject={activeSubject} today={today} onAdd={onAddDoc} onMakeQuestions={makeQuestions} onOpen={onOpenDoc} onRemove={setRemoving} />}
        {tab === "progress" && <ProgressTab decks={decks} log={log} today={today} subjects={subjects} subject={activeSubject} />}
      </div>

      <input ref={fileInput} type="file" hidden accept={DOCUMENT_ACCEPT} aria-label="Chọn tài liệu" onChange={(e) => void onFilePicked(e.target.files?.[0])} />
      {!hasServer && <p className="m-0 px-[22px] pb-4 text-xs text-muted">{LEARN_COPY.previewNote}</p>}

      <RemoveDocDialog doc={removing} onCancel={() => setRemoving(null)} onConfirm={confirmRemoveDoc} />
      <ReviewSession session={session} today={today} onClose={() => setSession(null)} />
      <DeckEditor
        request={editor}
        today={today}
        onClose={() => setEditor(null)}
        onSaved={onSaved}
        aiOn={ai.status !== null}
        onAi={() => {
          setEditor(null);
          openCreate();
        }}
      />
      <CreateDeckDialog request={gen} today={today} onClose={() => setGen(null)} onCreated={onCreated} />
    </section>
  );
}
