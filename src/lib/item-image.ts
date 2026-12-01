import { ITEM_IMAGE_MAX_BYTES, ITEM_IMAGE_MAX_SIDE, IMAGE_COPY } from "@/config/item-image";
import { ApiClientError } from "@/lib/api/client";
import { completeImageRemote, startImageRemote } from "@/lib/learn-api";

/** Sizes to try, biggest first: each step is smaller until the file fits what the server takes. */
const STEPS = [
  { scale: 1, quality: 0.9 },
  { scale: 1, quality: 0.78 },
  { scale: 0.8, quality: 0.78 },
  { scale: 0.6, quality: 0.72 },
  { scale: 0.45, quality: 0.7 },
];

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** The size a picture of `width` × `height` gets so its longest side is at most `max` (never bigger than it is). */
export function fitSize(width: number, height: number, max = ITEM_IMAGE_MAX_SIDE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/**
 * A picture the person gave (a screenshot pasted, a file picked) as a WebP that fits what the server takes (a JPEG in a browser that cannot make WebP):
 * its longest side is cut to 1600 pixels and the quality lowered until it is under 2 MB. A transparent picture gets a white background.
 * Throws an ApiClientError whose message can be shown when the file is not a picture or cannot be made small enough.
 */
export async function shrinkImage(file: Blob): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new ApiClientError(0, "not_image", IMAGE_COPY.notImage);
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ApiClientError(0, "unreadable", IMAGE_COPY.unreadable);
  }
  try {
    const base = fitSize(bitmap.width, bitmap.height);
    for (const step of STEPS) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(base.width * step.scale));
      canvas.height = Math.max(1, Math.round(base.height * step.scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new ApiClientError(0, "unreadable", IMAGE_COPY.unreadable);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob = await toBlob(canvas, "image/webp", step.quality);
      if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", step.quality);
      if (blob && blob.size <= ITEM_IMAGE_MAX_BYTES) return blob;
    }
  } finally {
    bitmap.close();
  }
  throw new ApiClientError(0, "too_big", IMAGE_COPY.tooBig);
}

/**
 * Sends the picture of a question: the server checks the type and the size and answers with a short-lived address of the private bucket, the file
 * goes straight there from the browser, and the server is told it arrived (it looks for the file before it counts). Returns the id the question names.
 * Throws an ApiClientError whose message can be shown.
 */
export async function uploadItemImage(blob: Blob): Promise<string> {
  const id = crypto.randomUUID();
  const ticket = await startImageRemote({ id, size: blob.size, type: blob.type });
  let sent: Response;
  try {
    sent = await fetch(ticket.upload.url, { method: ticket.upload.method, headers: ticket.upload.headers, body: blob });
  } catch {
    throw new ApiClientError(0, "network", "Không tải được hình lên. Hãy kiểm tra mạng rồi thử lại.");
  }
  if (!sent.ok) throw new ApiClientError(sent.status, "upload_failed", "Không tải được hình lên. Hãy thử lại.");
  await completeImageRemote(id);
  return id;
}

/** The first picture in what was pasted or dropped (the files, or what the clipboard holds), or null. */
export function pickedImage(data: { files?: FileList | null; items?: DataTransferItemList | null }): File | null {
  for (const f of Array.from(data.files ?? [])) if (f.type.startsWith("image/")) return f;
  for (const it of Array.from(data.items ?? [])) if (it.kind === "file" && it.type.startsWith("image/")) return it.getAsFile();
  return null;
}
