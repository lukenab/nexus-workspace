import { z } from "zod";
import { BODY_MAX_BYTES, PAGE_DEFAULT, PAGE_MAX } from "@/config/api";
import { ApiError } from "@/lib/api/errors";

/** ?limit=&cursor= of every list route. */
export const pageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(PAGE_MAX).default(PAGE_DEFAULT),
  cursor: z.string().max(200).optional(),
});

export const uuid = z.uuid();

/** The JSON body of a request, checked with a schema. Too big or not JSON is 400, a body that does not fit the schema is 422. */
export async function parseBody<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > BODY_MAX_BYTES) throw new ApiError("bad_request", "Nội dung gửi lên quá lớn.");
  const text = await req.text();
  if (new TextEncoder().encode(text).length > BODY_MAX_BYTES) throw new ApiError("bad_request", "Nội dung gửi lên quá lớn.");
  let raw: unknown;
  try {
    raw = text ? JSON.parse(text) : {};
  } catch {
    throw new ApiError("bad_request", "Nội dung gửi lên không phải JSON hợp lệ.");
  }
  return schema.parse(raw);
}

/** The query string of a request, checked with a schema (a number arrives as text, so use z.coerce). */
export function parseQuery<S extends z.ZodType>(req: Request, schema: S): z.infer<S> {
  return schema.parse(Object.fromEntries(new URL(req.url).searchParams));
}

/** A path parameter that must be a uuid; anything else is just "not found" (no 500, no hint). */
export function parseId(raw: string): string {
  const parsed = uuid.safeParse(raw);
  if (!parsed.success) throw new ApiError("not_found");
  return parsed.data;
}
