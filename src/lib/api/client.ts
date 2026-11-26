/** What a /api route answered when it was not OK (the shape of lib/api/errors.ts), or "network" when nothing answered. */
export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

type Init = { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown; signal?: AbortSignal };

/** fetch for our own /api routes: JSON in and out, same-origin cookies, and every failure thrown as an ApiClientError. */
export async function apiFetch<T>(path: string, init: Init = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? "GET",
      credentials: "same-origin",
      headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiClientError(0, "network", "Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.");
  }
  if (res.ok) return (res.status === 204 ? undefined : await res.json()) as T;
  let body: { error?: { code?: string; message?: string; fields?: Record<string, string> } } | null = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON: use the generic message below */
  }
  throw new ApiClientError(res.status, body?.error?.code ?? "internal", body?.error?.message ?? "Có lỗi xảy ra. Hãy thử lại sau.", body?.error?.fields);
}
