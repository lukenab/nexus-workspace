"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { PLAN_ICONS } from "@/config/plan";
import { TASK_FILE_ACCEPT, TASK_FILE_COPY, TASK_FILE_MAX_BYTES, TASK_FILES_MAX } from "@/config/task-files";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { useTaskFiles } from "@/hooks/use-task-files";
import { ApiClientError } from "@/lib/api/client";
import { fileSizeText } from "@/lib/file-size";
import { openTaskFile, removeTaskFile, uploadTaskFile, type FileOwner, type TaskFile } from "@/lib/task-files-api";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const errorText = (e: unknown) => (e instanceof ApiClientError ? e.message : TASK_FILE_COPY.failed);

/**
 * "Tệp đính kèm" of a task (the task dialog) or of a note (the note editor): the files (open one, remove one), and a drop zone: drag
 * files on it, or "Thêm tệp". The files go straight to the private bucket (lib/task-files-api.ts). Without a server there is nowhere to
 * keep them, and it says so. `pickerRef` is given a function that opens the file picker (the paperclip of the note toolbar uses it).
 *
 * `compact` (the note): no frame, no title, no button and no hint, because the toolbar has the paperclip. Only the files already
 * attached are listed, under the text, and files can be dropped anywhere on the page while the note is open.
 */
export function AttachedFiles({ owner, pickerRef, compact = false }: { owner: FileOwner; pickerRef?: MutableRefObject<(() => void) | null>; compact?: boolean }) {
  const hasServer = useDatabaseOn();
  const notify = useUi((s) => s.notify);
  const { files, loading, error, refresh } = useTaskFiles(owner);
  const what = "taskId" in owner ? "việc" : "ghi chú";
  const [sending, setSending] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const depth = useRef(0);

  useEffect(() => {
    if (!pickerRef) return;
    pickerRef.current = () => (hasServer ? picker.current?.click() : notify(TASK_FILE_COPY.signIn));
    return () => void (pickerRef.current = null);
  }, [pickerRef, hasServer, notify]);

  const add = async (list: File[]) => {
    let count = files.length;
    for (const file of list) {
      if (count >= TASK_FILES_MAX) {
        notify(TASK_FILE_COPY.full(what));
        break;
      }
      if (file.size > TASK_FILE_MAX_BYTES) {
        notify(TASK_FILE_COPY.tooBig(file.name));
        continue;
      }
      setSending((s) => [...s, file.name]);
      try {
        await uploadTaskFile(file, owner);
        count++;
        notify(TASK_FILE_COPY.added(file.name));
        await refresh();
      } catch (e) {
        notify(errorText(e));
      } finally {
        setSending((s) => s.filter((n, i) => i !== s.indexOf(file.name)));
      }
    }
  };

  const remove = async (file: TaskFile) => {
    setConfirming(null);
    try {
      await removeTaskFile(file.id);
      notify(TASK_FILE_COPY.removed(file.name));
      await refresh();
    } catch (e) {
      notify(errorText(e));
    }
  };

  const open = async (file: TaskFile) => {
    try {
      await openTaskFile(file.id);
    } catch (e) {
      notify(errorText(e));
    }
  };

  const onDrop = (e: { preventDefault: () => void; dataTransfer: DataTransfer }) => {
    e.preventDefault();
    depth.current = 0;
    setDragging(false);
    void add(Array.from(e.dataTransfer.files));
  };

  // compact: the whole page is the drop zone
  const dropOnPage = useRef(onDrop);
  useEffect(() => {
    dropOnPage.current = onDrop;
  });
  useEffect(() => {
    if (!compact || !hasServer) return;
    const hasFiles = (e: globalThis.DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const enter = (e: globalThis.DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current++;
      setDragging(true);
    };
    const over = (e: globalThis.DragEvent) => hasFiles(e) && e.preventDefault();
    const leave = (e: globalThis.DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    };
    const drop = (e: globalThis.DragEvent) => hasFiles(e) && dropOnPage.current(e as unknown as { preventDefault: () => void; dataTransfer: DataTransfer });
    document.addEventListener("dragenter", enter);
    document.addEventListener("dragover", over);
    document.addEventListener("dragleave", leave);
    document.addEventListener("drop", drop);
    return () => {
      document.removeEventListener("dragenter", enter);
      document.removeEventListener("dragover", over);
      document.removeEventListener("dragleave", leave);
      document.removeEventListener("drop", drop);
    };
  }, [compact, hasServer]);

  const fileList = (
    <>
      {(files.length > 0 || sending.length > 0) && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {files.map((file) => (
            <li key={file.id} className="flex items-center gap-2.5">
              <span aria-hidden="true" className="grid h-6 min-w-9 shrink-0 place-items-center rounded-md bg-track px-1.5 text-[10.5px] font-extrabold tracking-[.04em] text-muted">
                {file.ext}
              </span>
              <button
                type="button"
                onClick={() => void open(file)}
                title={TASK_FILE_COPY.open(file.name)}
                aria-label={TASK_FILE_COPY.open(file.name)}
                className="min-h-9 min-w-0 flex-auto cursor-pointer truncate border-0 bg-transparent p-0 text-left text-sm font-semibold text-ink hover:underline"
              >
                {file.name}
              </button>
              <span className="shrink-0 text-xs text-muted tabular-nums">{fileSizeText(file.sizeBytes)}</span>
              {confirming === file.id ? (
                <Button size="sm" variant="danger" autoFocus onClick={() => void remove(file)} onBlur={() => setConfirming(null)} className="px-3 text-xs font-bold">
                  {TASK_FILE_COPY.confirmRemove}
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirming(file.id)}
                  aria-label={TASK_FILE_COPY.remove(file.name)}
                  title={TASK_FILE_COPY.remove(file.name)}
                  className="grid size-9 shrink-0 place-items-center border-0 bg-transparent p-0 text-muted hover:text-ink"
                >
                  <Icon d={PLAN_ICONS.close} size={13} />
                </button>
              )}
            </li>
          ))}
          {sending.map((name, i) => (
            <li key={`${name}-${i}`} role="status" className="flex items-center gap-2.5 text-[13px] text-muted">
              <span aria-hidden="true" className="size-3.5 shrink-0 animate-pulse rounded-full bg-accent motion-reduce:animate-none" />
              <span className="min-w-0 truncate">{TASK_FILE_COPY.sending(name)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );

  const picked = (
    <input
      ref={picker}
      type="file"
      multiple
      accept={TASK_FILE_ACCEPT}
      aria-label={TASK_FILE_COPY.pick}
      className="sr-only"
      tabIndex={-1}
      onChange={(e) => {
        void add(Array.from(e.target.files ?? []));
        e.target.value = "";
      }}
    />
  );

  if (compact) {
    if (!hasServer) return null;
    const any = files.length > 0 || sending.length > 0;
    return (
      <>
        {picked}
        {dragging && <p className="m-0 mt-4 rounded-xl border border-dashed border-accent py-4 text-center text-sm font-semibold text-accent dark:text-focus">{TASK_FILE_COPY.drop}</p>}
        {(any || error) && !dragging && (
          <section aria-label={TASK_FILE_COPY.title} className="mt-4 flex flex-col gap-2 border-t border-card-line pt-3">
            {error && (
              <p role="alert" className="m-0 text-[13px] text-danger">
                {TASK_FILE_COPY.loadError}
              </p>
            )}
            {fileList}
          </section>
        )}
      </>
    );
  }

  if (!hasServer) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-dashed border-card-line px-3.5 py-2.5 text-[13px] text-muted">
        <Icon d={PLAN_ICONS.clip} size={15} className="shrink-0" />
        <span>
          <strong className="font-bold text-ink">{TASK_FILE_COPY.title}</strong> · {TASK_FILE_COPY.signIn}
        </span>
      </div>
    );
  }

  return (
    <section
      aria-label={TASK_FILE_COPY.title}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        depth.current++;
        setDragging(true);
      }}
      onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
      onDragLeave={() => {
        depth.current = Math.max(0, depth.current - 1);
        if (depth.current === 0) setDragging(false);
      }}
      onDrop={onDrop}
      className={cn("flex flex-col gap-2 rounded-xl border border-dashed px-3.5 py-3 transition-colors motion-reduce:transition-none", dragging ? "border-accent bg-hover" : "border-card-line")}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <h3 className="m-0 flex min-w-0 flex-auto items-center gap-1.5 text-sm font-extrabold whitespace-nowrap">
          <Icon d={PLAN_ICONS.clip} size={15} className="shrink-0" />
          {TASK_FILE_COPY.title}
          <span className="font-semibold text-muted tabular-nums">{files.length}</span>
        </h3>
        {picked}
        <Button size="sm" onClick={() => picker.current?.click()} disabled={files.length >= TASK_FILES_MAX} className="px-3.5 text-[13px] font-bold">
          {TASK_FILE_COPY.add}
        </Button>
      </div>

      {dragging ? (
        <p className="m-0 py-3 text-center text-sm font-semibold text-accent dark:text-focus">{TASK_FILE_COPY.drop}</p>
      ) : (
        <>
          {loading && <p className="m-0 text-[13px] text-muted">{TASK_FILE_COPY.loading}</p>}
          {error && (
            <p role="alert" className="m-0 text-[13px] text-danger">
              {TASK_FILE_COPY.loadError}
            </p>
          )}
          {fileList}
          {!loading && files.length === 0 && sending.length === 0 && <p className="m-0 text-[13px] leading-snug text-muted">{TASK_FILE_COPY.hint}</p>}
        </>
      )}
    </section>
  );
}
