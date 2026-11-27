"use client";

import { useState, type CSSProperties } from "react";
import { LEARN_COPY } from "@/config/learn";
import { SUBJECT_COPY } from "@/config/subjects";
import { agoText, docKind, inSubject, matchesQuery } from "@/lib/learn";
import type { LearnDoc } from "@/types/learn";
import type { Subject } from "@/types/subjects";

type Props = {
  docs: LearnDoc[];
  byId: (id: string | null) => Subject | null;
  subject: string;
  today: number;
  onAdd: () => void;
  onMakeQuestions: (doc: LearnDoc) => void;
  /** Opens the file of a document (only offered when it has one). */
  onOpen: (doc: LearnDoc) => void;
  /** Removes a document (the page asks first). */
  onRemove: (doc: LearnDoc) => void;
};

/** Tài liệu: search, add, and turn a document into questions. */
export function DocsTab({ docs, byId, subject, today, onAdd, onMakeQuestions, onOpen, onRemove }: Props) {
  const [query, setQuery] = useState("");
  const shown = docs.filter((d) => inSubject(d.subjectId, subject) && (!query.trim() || matchesQuery(d.name, query)));
  return (
    <div className="lr-body">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={LEARN_COPY.searchDocs}
          placeholder={LEARN_COPY.searchDocs}
          className="min-h-11 min-w-0 flex-[1_1_200px] rounded-pill border border-card-line bg-card px-4 text-sm text-ink placeholder:text-muted"
        />
        <button type="button" className="lr-ghost" onClick={onAdd}>
          {LEARN_COPY.addDoc}
        </button>
      </div>
      {shown.length === 0 ? (
        <p className="m-0 py-6 text-center text-[15px] text-muted">{LEARN_COPY.noDocs}</p>
      ) : (
        <div className="lr-list">
          {shown.map((doc) => {
            const own = byId(doc.subjectId);
            return (
            <div key={doc.id} className="lr-row lr-row--doc">
              <span className="lr-tag" data-kind={docKind(doc.ext)} aria-hidden="true">
                {doc.ext}
              </span>
              <div className="lr-main">
                <span className="lr-name" title={doc.name}>
                  <span className="sr-only">{doc.ext}: </span>
                  {doc.name}
                </span>
                <span className="lr-sub">
                  <span aria-hidden="true" className="lr-dot" style={own ? ({ "--hc": own.color } as CSSProperties) : undefined} />
                  <span className="truncate">
                    {own ? own.name : SUBJECT_COPY.noSubject} · {agoText(doc.addedAt, today)}
                  </span>
                </span>
              </div>
              <div className="lr-actions">
                {doc.hasFile && (
                  <button type="button" className="lr-ghost" aria-label={`${LEARN_COPY.openDoc} ${doc.name}`} onClick={() => onOpen(doc)}>
                    {LEARN_COPY.openDoc}
                  </button>
                )}
                <button type="button" className="lr-ghost" aria-label={`${LEARN_COPY.makeQuestions} từ ${doc.name}`} onClick={() => onMakeQuestions(doc)}>
                  {LEARN_COPY.makeQuestions}
                </button>
                <button type="button" className="lr-ghost lr-ghost--danger" aria-label={`${LEARN_COPY.removeDoc} ${doc.name}`} onClick={() => onRemove(doc)}>
                  {LEARN_COPY.removeDoc}
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
