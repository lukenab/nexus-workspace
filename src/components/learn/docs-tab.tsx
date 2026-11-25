"use client";

import { useState, type CSSProperties } from "react";
import { LEARN_COPY } from "@/config/learn";
import { agoText, inSubject, matchesQuery, subjectColor } from "@/lib/learn";
import type { LearnDoc } from "@/types/learn";

type Props = {
  docs: LearnDoc[];
  subjects: string[];
  subject: string;
  today: number;
  onAdd: () => void;
  onMakeQuestions: (doc: LearnDoc) => void;
};

/** Tài liệu: search, add, and turn a document into questions. */
export function DocsTab({ docs, subjects, subject, today, onAdd, onMakeQuestions }: Props) {
  const [query, setQuery] = useState("");
  const shown = docs.filter((d) => inSubject(d.subject, subject) && (!query.trim() || matchesQuery(d.name, query)));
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
          {shown.map((doc) => (
            <div key={doc.id} className="lr-row lr-row--doc">
              <span className="lr-tag" aria-hidden="true">
                {doc.ext}
              </span>
              <div className="lr-main">
                <span className="lr-name" title={doc.name}>
                  <span className="sr-only">{doc.ext}: </span>
                  {doc.name}
                </span>
                <span className="lr-sub">
                  <span aria-hidden="true" className="lr-dot" style={{ "--hc": subjectColor(doc.subject, subjects) } as CSSProperties} />
                  <span className="truncate">
                    {doc.subject} · {agoText(doc.addedAt, today)}
                  </span>
                </span>
              </div>
              <button type="button" className="lr-ghost" aria-label={`${LEARN_COPY.makeQuestions} từ ${doc.name}`} onClick={() => onMakeQuestions(doc)}>
                {LEARN_COPY.makeQuestions}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
