"use client";

import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { SUBJECT_COPY, SUBJECT_MESSAGES, SUBJECT_NAME_MAX, SUBJECT_UNDO_MS } from "@/config/subjects";
import { useSubjectList } from "@/hooks/use-subjects";
import { cycleColor, subjectUsage, type SubjectUsage } from "@/lib/subjects";
import { useLearn } from "@/stores/learn-store";
import { usePlan } from "@/stores/plan-store";
import { useSubjects } from "@/stores/subjects-store";
import { useUi } from "@/stores/ui-store";
import type { Subject } from "@/types/subjects";

/** Cài đặt → Môn học: add, rename, recolor, archive and delete the subjects used by Kế hoạch and Học tập. */
export function SubjectsTab() {
  const { active, all } = useSubjectList();
  const tasks = usePlan((s) => s.tasks);
  const decks = useLearn((s) => s.decks);
  const docs = useLearn((s) => s.docs);
  const create = useSubjects((s) => s.create);
  const notify = useUi((s) => s.notify);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const usage = useMemo(() => new Map(all.map((s) => [s.id, subjectUsage(s.id, { tasks, decks, docs })])), [all, tasks, decks, docs]);
  const archived = all.filter((s) => s.archivedAt);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const result = create(draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDraft("");
    setError(null);
    notify(SUBJECT_MESSAGES.created(result.subject.name));
  };

  return (
    <div className="flex flex-col gap-4">
      <form noValidate onSubmit={add} className="flex flex-wrap items-start gap-2">
        <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1">
          <input
            value={draft}
            maxLength={SUBJECT_NAME_MAX}
            placeholder={SUBJECT_COPY.newName}
            aria-label={SUBJECT_COPY.newName}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "nx-sj-error" : undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            className="min-h-11 w-full rounded-pill border border-card-line bg-card px-4 text-sm text-ink placeholder:text-muted aria-invalid:border-danger"
          />
          {error && (
            <p id="nx-sj-error" role="alert" className="m-0 px-2 text-xs font-semibold text-danger">
              {error}
            </p>
          )}
        </div>
        <Button type="submit" variant="primary">
          {SUBJECT_COPY.add}
        </Button>
      </form>

      {all.length === 0 && <p className="m-0 py-4 text-[15px] text-muted">{SUBJECT_COPY.empty}</p>}

      {active.length > 0 && (
        <ul className="m-0 list-none p-0">
          {active.map((s) => (
            <SubjectRow key={s.id} subject={s} usage={usage.get(s.id)} />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section aria-labelledby="nx-sj-archived">
          <h3 id="nx-sj-archived" className="m-0 mb-1 text-[13px] font-bold tracking-[0.04em] text-muted uppercase">
            {SUBJECT_COPY.archivedHeading}
          </h3>
          <ul className="m-0 list-none p-0">
            {archived.map((s) => (
              <SubjectRow key={s.id} subject={s} usage={usage.get(s.id)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function SubjectRow({ subject, usage }: { subject: Subject; usage: SubjectUsage | undefined }) {
  const { rename, setColor, archive, unarchive, remove, restore } = useSubjects.getState();
  const notify = useUi((s) => s.notify);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(subject.name);
  const [error, setError] = useState<string | null>(null);
  const used = usage?.total ?? 0;
  const isArchived = subject.archivedAt !== null;

  const startEdit = () => {
    setDraft(subject.name);
    setError(null);
    setEditing(true);
  };
  const cancel = () => {
    setEditing(false);
    setError(null);
  };
  const save = (e?: FormEvent) => {
    e?.preventDefault();
    const result = rename(subject.id, draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setEditing(false);
    setError(null);
    notify(SUBJECT_MESSAGES.renamed(result.subject.name));
  };
  const toggleArchive = () => {
    if (isArchived) {
      unarchive(subject.id);
      notify(SUBJECT_MESSAGES.unarchived(subject.name));
    } else {
      archive(subject.id);
      notify(SUBJECT_MESSAGES.archived(subject.name));
    }
  };
  const del = () => {
    const result = remove(subject.id);
    if (!result.ok) {
      notify(result.error);
      return;
    }
    notify(SUBJECT_MESSAGES.removed(subject.name), SUBJECT_UNDO_MS, { label: "Hoàn tác", run: () => restore(result.removed, result.index) });
  };

  const detail = used > 0 && usage ? SUBJECT_COPY.usage(usage.decks, usage.docs, usage.tasks) : SUBJECT_COPY.noData;

  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-card-line py-1.5 first:border-t-0">
      <button
        type="button"
        aria-label={`Đổi màu môn ${subject.name}`}
        title="Đổi màu"
        onClick={() => setColor(subject.id, cycleColor(subject.color))}
        className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-transparent p-0 hover:bg-hover"
      >
        <span aria-hidden="true" style={{ "--hc": subject.color } as CSSProperties} className="size-4 rounded-full bg-(--hc)" />
      </button>

      {editing ? (
        <form noValidate onSubmit={save} className="flex min-w-0 flex-[1_1_240px] flex-wrap items-center gap-1">
          <div className="flex min-w-0 flex-[1_1_160px] flex-col gap-1">
            <input
              autoFocus
              value={draft}
              maxLength={SUBJECT_NAME_MAX}
              aria-label={`Tên mới của môn ${subject.name}`}
              aria-invalid={error ? true : undefined}
              onChange={(e) => {
                setDraft(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key !== "Escape") return;
                e.preventDefault();
                e.stopPropagation();
                cancel();
              }}
              className="min-h-11 w-full rounded-xl border border-card-line bg-card px-3 text-sm font-semibold text-ink aria-invalid:border-danger"
            />
            {error && (
              <p role="alert" className="m-0 px-1 text-xs font-semibold text-danger">
                {error}
              </p>
            )}
          </div>
          <button type="submit" className="lr-ghost">
            Lưu
          </button>
          <button type="button" className="lr-ghost !text-ink" onClick={cancel}>
            Hủy
          </button>
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-[1_1_160px]">
            <div className="truncate text-[15px] font-bold">{subject.name}</div>
            <div className="truncate text-[13px] text-muted">{detail}</div>
          </div>
          <div className="flex flex-wrap items-center">
            <button type="button" className="lr-ghost" aria-label={`Đổi tên môn ${subject.name}`} onClick={startEdit}>
              Đổi tên
            </button>
            <button type="button" className="lr-ghost" aria-label={`${isArchived ? "Bỏ lưu trữ" : "Lưu trữ"} môn ${subject.name}`} onClick={toggleArchive}>
              {isArchived ? "Bỏ lưu trữ" : "Lưu trữ"}
            </button>
            <button
              type="button"
              className="lr-ghost !text-danger"
              aria-label={`Xóa môn ${subject.name}`}
              disabled={used > 0}
              title={used > 0 ? SUBJECT_MESSAGES.inUse : undefined}
              onClick={del}
            >
              Xóa
            </button>
          </div>
        </>
      )}
    </li>
  );
}
