"use client";

import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { IMAGE_COPY, ITEM_IMAGE_ACCEPT } from "@/config/item-image";
import { cn } from "@/lib/utils";

/**
 * The picture of a question as the study screens show it (a table, a diagram): at most 300 pixels high to begin with so the options stay in view,
 * and a click shows it at its full width (the screen scrolls). `src` is a signed address; while it is not known yet there is a placeholder of the same width.
 * Give it a `key` of the picture's id so a new question starts small again.
 */
export function QuestionPicture({ src, className, zoom, onZoom }: { src: string | undefined; className?: string; zoom?: boolean; onZoom?: (zoom: boolean) => void }) {
  const [own, setOwn] = useState(false);
  const [failed, setFailed] = useState(false);
  const zoomed = zoom ?? own;
  const toggle = () => (onZoom ? onZoom(!zoomed) : setOwn(!own));
  if (failed) return <p role="status" className={cn("m-0 text-[13px] text-muted", className)}>{IMAGE_COPY.loadFailed}</p>;
  if (!src) return <div role="img" aria-label={IMAGE_COPY.uploading} className={cn("grid h-28 w-full place-items-center rounded-xl bg-track text-[13px] text-muted", className)}>{IMAGE_COPY.uploading}</div>;
  return (
    <button
      type="button"
      aria-label={zoomed ? IMAGE_COPY.zoomOut : IMAGE_COPY.zoomIn}
      aria-pressed={zoomed}
      title={zoomed ? IMAGE_COPY.zoomOut : IMAGE_COPY.zoomIn}
      onClick={toggle}
      className={cn("block max-w-full cursor-zoom-in overflow-auto rounded-xl border border-card-line bg-white p-0", zoomed && "cursor-zoom-out", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a signed address of the private bucket that lasts five minutes: next/image would cache and resize it for nothing */}
      <img src={src} alt={IMAGE_COPY.alt} draggable={false} onError={() => setFailed(true)} className={cn("block h-auto max-w-full", zoomed ? "w-auto" : "max-h-[300px] w-auto object-contain")} />
    </button>
  );
}

/**
 * The card of a question in a study window: the text, and when the question has a picture, the picture beside it where the window is wide (a table next to
 * its question, as on an exam paper) and under it where it is narrow. Clicking the picture shows it at its full width under the text. Give it a `key` per
 * question so the next one starts small again.
 */
export function QuestionCard({ children, picture, src }: { children: ReactNode; picture: string | undefined; src: string | undefined }) {
  const [zoom, setZoom] = useState(false);
  return (
    <div className={cn("rounded-[18px] border border-card-line bg-card px-[22px] py-5", picture && !zoom && "grid items-start gap-4 min-[800px]:grid-cols-2")}>
      {children}
      {picture && <QuestionPicture src={src} zoom={zoom} onZoom={setZoom} className={cn(zoom ? "mt-4" : "max-[799px]:mt-4")} />}
    </div>
  );
}

type FieldProps = {
  /** The number of the question in the editor, for the labels. */
  n: number;
  /** The picture it has (an address to show it), if any. */
  src: string | undefined;
  hasImage: boolean;
  /** The import said it has a table or a figure and none was added yet. */
  needsImage: boolean;
  busy: boolean;
  onFile: (file: File) => void;
  onRemove: () => void;
};

/** What the deck editor shows under a question for its picture: the picture with "Đổi hình" and "Bỏ hình", or a box to add one (paste, drop, or pick a file). */
export function PictureField({ n, src, hasImage, needsImage, busy, onFile, onRemove }: FieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onFile(file);
  };
  return (
    <div className="flex flex-col gap-2">
      <input ref={input} type="file" accept={ITEM_IMAGE_ACCEPT} aria-label={`${IMAGE_COPY.add} (mục ${n})`} hidden onChange={pick} />
      {hasImage && (
        <div className="flex flex-wrap items-start gap-3">
          <div className="w-full max-w-[420px] min-w-0 flex-1">{busy ? <div role="status" className="grid h-28 place-items-center rounded-xl bg-track text-[13px] text-muted">{IMAGE_COPY.uploading}</div> : <QuestionPicture key={src ?? "none"} src={src} />}</div>
          <div className="flex gap-1.5">
            <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
              {IMAGE_COPY.replace}
            </Button>
            <Button size="sm" disabled={busy} onClick={onRemove}>
              {IMAGE_COPY.remove}
            </Button>
          </div>
        </div>
      )}
      {!hasImage && (
        <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed px-3 py-2", needsImage ? "border-accent" : "border-card-line")}>
          <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? IMAGE_COPY.uploading : IMAGE_COPY.add}
          </Button>
          <span className="min-w-0 flex-1 text-[13px] text-muted">{needsImage ? IMAGE_COPY.needs : IMAGE_COPY.addHint}</span>
        </div>
      )}
    </div>
  );
}
