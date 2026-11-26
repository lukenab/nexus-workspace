"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { ARCHIVE_COPY, ARCHIVE_PAGE_SIZE, ARCHIVE_TABS, ARCHIVE_TYPES, ARCHIVE_UNDO_MS } from "@/config/archive";
import { useArchiveView } from "@/hooks/use-archive-view";
import type { ArchiveEntry, ArchiveTab } from "@/lib/archive";
import { agoText } from "@/lib/learn";
import { deleteItem, restoreItem, undoDelete } from "@/stores/archive-actions";
import { useUi } from "@/stores/ui-store";

/** Lưu trữ: what was put away, by kind, with restore and a delete that can be undone for a few seconds. */
export function ArchivePage() {
  const [tab, setTab] = useState<ArchiveTab>("all");
  const [q, setQ] = useState("");
  const [asking, setAsking] = useState<string | null>(null);
  const [pages, setPages] = useState(1);
  const notify = useUi((s) => s.notify);
  const tabButtons = useRef<Record<string, HTMLButtonElement | null>>({});
  const { today, entries, counts } = useArchiveView(tab, q);

  if (today === null) {
    return (
      <section aria-label={ARCHIVE_COPY.panel} aria-busy="true" className="lr-panel">
        <p className="m-0 px-6 py-12 text-center text-[15px] text-muted">{ARCHIVE_COPY.loading}</p>
      </section>
    );
  }

  const selectTab = (next: ArchiveTab) => {
    setTab(next);
    setAsking(null);
    setPages(1);
  };
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = ARCHIVE_TABS.findIndex((t) => t.id === tab);
    const to = e.key === "ArrowRight" ? at + 1 : e.key === "ArrowLeft" ? at - 1 : e.key === "Home" ? 0 : e.key === "End" ? ARCHIVE_TABS.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = ARCHIVE_TABS[(to + ARCHIVE_TABS.length) % ARCHIVE_TABS.length].id;
    selectTab(next);
    tabButtons.current[next]?.focus();
  };

  const restore = (e: ArchiveEntry) => {
    const title = restoreItem(e.type, e.id);
    if (title !== null) notify(ARCHIVE_COPY.restored(title));
  };
  const remove = (e: ArchiveEntry) => {
    const title = deleteItem(e.type, e.id);
    setAsking(null);
    if (title !== null) notify(ARCHIVE_COPY.deleted(title), ARCHIVE_UNDO_MS, { label: ARCHIVE_COPY.undo, run: () => void undoDelete(e.type, e.id) });
  };

  const shown = entries.slice(0, pages * ARCHIVE_PAGE_SIZE);
  const emptyAll = counts.all === 0;
  const emptyText = q.trim() ? ARCHIVE_COPY.noMatch : ARCHIVE_COPY.emptyTab;

  return (
    <section aria-label={ARCHIVE_COPY.panel} className="lr-panel">
      <div className="lr-head">
        <div role="tablist" aria-label={ARCHIVE_COPY.tabs} className="lr-tabs lr-tabs--wrap" onKeyDown={onTabKey}>
          {ARCHIVE_TABS.map((t) => (
            <button
              key={t.id}
              ref={(el) => {
                tabButtons.current[t.id] = el;
              }}
              id={`ar-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              aria-controls="ar-panel"
              tabIndex={tab === t.id ? 0 : -1}
              className="lr-tab"
              onClick={() => selectTab(t.id)}
            >
              {t.label} · {counts[t.id]}
            </button>
          ))}
        </div>
        <div className="lr-tools">
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPages(1);
            }}
            aria-label={ARCHIVE_COPY.search}
            placeholder={ARCHIVE_COPY.search}
            className="min-h-11 w-[220px] max-w-full rounded-pill border border-card-line bg-card px-4 text-sm text-ink placeholder:text-muted"
          />
        </div>
      </div>

      <p className="m-0 px-6 pt-3.5 pb-1 text-[13px] leading-normal text-muted">{ARCHIVE_COPY.note}</p>

      <div role="tabpanel" id="ar-panel" aria-labelledby={`ar-tab-${tab}`}>
        {emptyAll ? (
          <div className="flex flex-col items-center gap-2.5 px-6 pt-11 pb-[52px] text-center">
            <Icon d="M3 7l9-4 9 4-9 4-9-4zM3 12l9 4 9-4M3 17l9 4 9-4" size={44} strokeWidth={1.5} className="text-accent" />
            <div className="text-base font-extrabold">{ARCHIVE_COPY.empty}</div>
            <p className="m-0 max-w-[380px] text-sm leading-normal text-muted">{ARCHIVE_COPY.emptyHint}</p>
          </div>
        ) : shown.length === 0 ? (
          <p className="m-0 px-6 pt-2 pb-5 text-sm text-muted">{emptyText}</p>
        ) : (
          <ul className="ar-list">
            {shown.map((e) => {
              const type = ARCHIVE_TYPES[e.type];
              const ask = asking === e.id;
              return (
                <li
                  key={`${e.type}:${e.id}`}
                  className="ar-row"
                  onKeyDown={(ev) => {
                    if (ask && ev.key === "Escape") {
                      ev.preventDefault();
                      ev.stopPropagation();
                      setAsking(null);
                    }
                  }}
                >
                  <span aria-hidden="true" className="ar-icon" style={{ "--hc": type.color } as CSSProperties}>
                    <Icon d={type.icon} size={20} strokeWidth={1.8} />
                  </span>
                  <div className="lr-main">
                    <span className="lr-name" title={e.title}>
                      <span className="sr-only">{type.label}: </span>
                      {e.title}
                    </span>
                    <span className="lr-sub">{e.sub}</span>
                  </div>
                  <div className="ar-when">{agoText(Date.parse(e.archivedAt), today)}</div>
                  <div className="ar-actions">
                    {/* distinct keys: the buttons are new elements, so autoFocus lands on Hủy */}
                    {ask ? (
                      <>
                        <button key="cancel" type="button" autoFocus className="lr-ghost !text-ink" onClick={() => setAsking(null)}>
                          {ARCHIVE_COPY.cancel}
                        </button>
                        <button key="confirm" type="button" className="lr-ghost !text-danger !font-extrabold" onClick={() => remove(e)}>
                          {ARCHIVE_COPY.removeForever}
                        </button>
                      </>
                    ) : (
                      <>
                        <button key="restore" type="button" className="lr-ghost" aria-label={`${ARCHIVE_COPY.restore} ${e.title}`} onClick={() => restore(e)}>
                          {ARCHIVE_COPY.restore}
                        </button>
                        <button key="remove" type="button" className="lr-ghost !text-ink !font-semibold" aria-label={`${ARCHIVE_COPY.removeForever} ${e.title}`} onClick={() => setAsking(e.id)}>
                          {ARCHIVE_COPY.remove}
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {shown.length < entries.length && (
          <div className="px-3 pb-3">
            <button type="button" className="lr-ghost" onClick={() => setPages((p) => p + 1)}>
              {ARCHIVE_COPY.more}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
