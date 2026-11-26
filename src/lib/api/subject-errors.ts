import { SUBJECT_MESSAGES } from "@/config/subjects";
import { ApiError } from "@/lib/api/errors";

/**
 * A subject repository answer that is not ok, as the error the route sends: not found → 404, a name or id already taken or a
 * subject still in use → 409 (the person's data conflicts with the request), everything else → 422 with the field named.
 */
export function subjectApiError(message: string): ApiError {
  if (message === SUBJECT_MESSAGES.notFound) return new ApiError("not_found");
  if (message === SUBJECT_MESSAGES.duplicate) return new ApiError("conflict", message, { name: message });
  if (message === SUBJECT_MESSAGES.inUse) return new ApiError("conflict", message);
  if (message === "Mã môn đã được dùng.") return new ApiError("conflict", message, { id: message });
  const field = message === "Mã môn không hợp lệ." ? "id" : message === "Màu không hợp lệ." ? "color" : "name";
  return new ApiError("validation", message, { [field]: message });
}
