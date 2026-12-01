import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ITEM_IMAGE_MAX_BYTES, ITEM_IMAGE_TYPES } from "@/config/item-image";
import { ApiError } from "@/lib/api/errors";

/**
 * Where the documents are kept: a private Cloudflare R2 bucket, reached with the S3 API. The bucket is never public. The browser
 * sends a file straight to R2 with a short-lived signed address made here (so the file never passes through the server), and
 * opens one with another short-lived signed address, made only after the route has checked the document is the person's.
 */
export type ObjectStore = {
  /** A signed address to PUT exactly `size` bytes of `contentType` to `key`. */
  presignUpload(key: string, opts: { contentType: string; size: number }): Promise<string>;
  /** A signed address to open `key` (with `name` as the file name when saved). */
  presignDownload(key: string, name: string): Promise<string>;
  /** A signed address to show `key` in a page (an <img>), not to save it. */
  presignView(key: string): Promise<string>;
  /** Copies a stored file to another key of the same bucket. */
  copy(fromKey: string, toKey: string): Promise<void>;
  /** The size of the stored file, or null when there is none. */
  head(key: string): Promise<{ size: number } | null>;
  remove(key: string): Promise<void>;
};

const UPLOAD_URL_SECONDS = 600;
const DOWNLOAD_URL_SECONDS = 300;

const env = () => ({
  accountId: process.env.R2_ACCOUNT_ID ?? "",
  accessKeyId: process.env.R2_ACCESS_KEY_ID ?? "",
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? "",
  bucket: process.env.R2_BUCKET ?? "",
});

/** All four R2 variables are set (or a store was put in place for a test). */
export function objectStoreConfigured(): boolean {
  if (override) return true;
  const e = env();
  return Boolean(e.accountId && e.accessKeyId && e.secretAccessKey && e.bucket);
}

let override: ObjectStore | null = null;
/** For tests: use this store instead of R2 (null puts R2 back). */
export const setObjectStoreForTests = (store: ObjectStore | null) => void (override = store);

let cached: { key: string; store: ObjectStore } | null = null;

/** The store, or a 503 "not ready" when R2 is not set up (the rest of the app does not need it). */
export function getObjectStore(): ObjectStore {
  if (override) return override;
  if (!objectStoreConfigured()) throw new ApiError("unavailable", "Chưa bật tính năng tải tệp lên.");
  const e = env();
  const id = `${e.accountId}|${e.bucket}|${e.accessKeyId}`;
  if (cached?.key === id) return cached.store;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${e.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: e.accessKeyId, secretAccessKey: e.secretAccessKey },
  });
  const store: ObjectStore = {
    presignUpload: (key, { contentType, size }) =>
      getSignedUrl(client, new PutObjectCommand({ Bucket: e.bucket, Key: key, ContentType: contentType, ContentLength: size }), { expiresIn: UPLOAD_URL_SECONDS }),
    presignDownload: (key, name) =>
      getSignedUrl(client, new GetObjectCommand({ Bucket: e.bucket, Key: key, ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(name)}` }), { expiresIn: DOWNLOAD_URL_SECONDS }),
    presignView: (key) => getSignedUrl(client, new GetObjectCommand({ Bucket: e.bucket, Key: key, ResponseContentDisposition: "inline" }), { expiresIn: DOWNLOAD_URL_SECONDS }),
    copy: async (fromKey, toKey) => void (await client.send(new CopyObjectCommand({ Bucket: e.bucket, Key: toKey, CopySource: `${e.bucket}/${fromKey.split("/").map(encodeURIComponent).join("/")}` }))),
    head: async (key) => {
      try {
        const res = await client.send(new HeadObjectCommand({ Bucket: e.bucket, Key: key }));
        return { size: Number(res.ContentLength ?? 0) };
      } catch (error) {
        const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
        if (status === 404) return null;
        throw error;
      }
    },
    remove: async (key) => void (await client.send(new DeleteObjectCommand({ Bucket: e.bucket, Key: key }))),
  };
  cached = { key: id, store };
  return store;
}

/** What may be uploaded: the extension (as the screens show it), the types the browser may send, and the biggest size (20 MB). */
export const DOCUMENT_TYPES: Record<string, { ext: string; mime: string[] }> = {
  pdf: { ext: "PDF", mime: ["application/pdf"] },
  pptx: { ext: "PPTX", mime: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"] },
  docx: { ext: "DOCX", mime: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"] },
  png: { ext: "ẢNH", mime: ["image/png"] },
  jpg: { ext: "ẢNH", mime: ["image/jpeg"] },
  jpeg: { ext: "ẢNH", mime: ["image/jpeg"] },
  webp: { ext: "ẢNH", mime: ["image/webp"] },
};
export const DOCUMENT_MAX_BYTES = 20 * 1024 * 1024;

/** What may be attached to a task: the document types and also Excel and plain text. Same size limit. */
export const TASK_FILE_TYPES: Record<string, { ext: string; mime: string[] }> = {
  ...DOCUMENT_TYPES,
  xlsx: { ext: "XLSX", mime: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"] },
  txt: { ext: "TXT", mime: ["text/plain"] },
};

/** What may be sent as the picture of a question and the biggest size: config/item-image.ts, which the browser reads too. */
export { ITEM_IMAGE_MAX_BYTES, ITEM_IMAGE_TYPES };
/** The key of a question's picture: under the person's id, with a name that is only the id. */
export const itemImageKey = (userId: string, imageId: string, mime: string): string => `u/${userId}/img/${imageId}.${ITEM_IMAGE_TYPES[mime] ?? "bin"}`;

/** Removes files from the bucket without failing the caller: a file that cannot be removed now is left (and nothing points to it any more). Returns how many were removed. */
export async function removeFilesQuietly(keys: string[]): Promise<number> {
  if (keys.length === 0 || !objectStoreConfigured()) return 0;
  const store = getObjectStore();
  let n = 0;
  for (const key of keys) {
    try {
      await store.remove(key);
      n++;
    } catch {
      /* busy or not reachable: the file stays */
    }
  }
  return n;
}

/** The key of a document in the bucket: always under the person's id, so nothing of one person can be named by another. The file name is made safe. */
export function documentKey(userId: string, docId: string, name: string): string {
  const safe = name.normalize("NFKD").replace(/[^\w.-]+/g, "_").replace(/\.{2,}/g, ".").replace(/^\.+/, "").slice(-80) || "file";
  return `u/${userId}/${docId}/${safe}`;
}
