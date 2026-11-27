import { ZodError } from "zod";
import { ConflictError, InvalidError, NotFoundError } from "@/db/errors";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/errors";

/**
 * One error shape for every /api route: `{ "error": { "code", "message", "fields"? } }`, the message in Vietnamese and never
 * a detail of the inside (no SQL, no stack, no table names). `fields` maps a field to what is wrong with it.
 */
export type ApiErrorCode = "bad_request" | "unauthorized" | "forbidden" | "not_found" | "conflict" | "validation" | "rate_limited" | "unavailable" | "internal" | "ai_consent" | "ai_limit" | "ai_budget" | "ai_document";

const STATUS: Record<ApiErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  validation: 422,
  rate_limited: 429,
  unavailable: 503,
  internal: 500,
  ai_consent: 403,
  ai_limit: 429,
  ai_budget: 503,
  ai_document: 422,
};
const MESSAGE: Record<ApiErrorCode, string> = {
  bad_request: "Yêu cầu không hợp lệ.",
  unauthorized: "Bạn cần đăng nhập.",
  forbidden: "Bạn không có quyền làm việc này.",
  not_found: "Không tìm thấy.",
  conflict: "Dữ liệu đã được sửa ở nơi khác. Hãy tải lại rồi thử lại.",
  validation: "Dữ liệu chưa hợp lệ.",
  rate_limited: "Bạn thao tác quá nhanh. Hãy thử lại sau ít giây.",
  unavailable: "Dịch vụ chưa sẵn sàng.",
  internal: "Có lỗi xảy ra. Hãy thử lại sau.",
  ai_consent: "Bạn cần đồng ý gửi nội dung tới dịch vụ AI trước.",
  ai_limit: "Bạn đã dùng hết lượt AI hôm nay.",
  ai_budget: "Tính năng AI tạm nghỉ vì đã hết ngân sách của tháng này.",
  ai_document: "Không dùng được tài liệu này.",
};

export class ApiError extends Error {
  readonly status: number;
  constructor(
    readonly code: ApiErrorCode,
    message?: string,
    readonly fields?: Record<string, string>,
    readonly retryAfterSec?: number,
  ) {
    super(message ?? MESSAGE[code]);
    this.name = "ApiError";
    this.status = STATUS[code];
  }
}

/** Whatever was thrown, as the ApiError the person gets. Anything unknown is a plain "internal": nothing of it leaks. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof UnauthorizedError) return new ApiError("unauthorized");
  if (error instanceof ForbiddenError) return new ApiError("forbidden");
  if (error instanceof NotFoundError) return new ApiError("not_found"); // the same answer whether it exists or is somebody else's
  if (error instanceof ConflictError) return new ApiError("conflict");
  if (error instanceof InvalidError) return new ApiError("validation", error.message, { [error.field]: error.message });
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) fields[issue.path.join(".") || "_"] ??= "Giá trị không hợp lệ.";
    return new ApiError("validation", undefined, fields);
  }
  return new ApiError("internal");
}

export function errorResponse(error: ApiError): Response {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (error.retryAfterSec !== undefined) headers["Retry-After"] = String(error.retryAfterSec);
  return Response.json({ error: { code: error.code, message: error.message, ...(error.fields ? { fields: error.fields } : {}) } }, { status: error.status, headers });
}
