import { apiFetch } from "@/lib/api/client";

/** Whether the person still has sample data in use, and "Xóa dữ liệu mẫu" (app/api/sample). */
export const fetchSample = async () => (await apiFetch<{ has: boolean }>("/api/sample")).has;
export const clearSampleRemote = () => apiFetch<{ ok: true; removed: number }>("/api/sample", { method: "DELETE" });
