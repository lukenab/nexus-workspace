import { apiFetch } from "@/lib/api/client";
import { FLASH_RUN_PREFIX, QUIZ_RUN_PREFIX, STORAGE_KEYS } from "@/lib/storage";
import { LAST_USER_KEY } from "@/lib/last-user";

/** Fetches the export and hands it to the browser as a file ("nexus-data-YYYY-MM-DD.json"). Throws an ApiClientError when it fails. */
export async function downloadExport(): Promise<void> {
  const data = await apiFetch<unknown>("/api/me/export");
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `nexus-data-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Deletes the account on the server (everything of the person's), then what this browser kept of it. */
export async function deleteMyAccount(confirm: string): Promise<void> {
  await apiFetch("/api/me/delete", { method: "POST", body: { confirm } });
  forgetThisBrowser();
}

/** The copies of the person's data in this browser (the persisted stores and "who signed in last"). */
export function forgetThisBrowser(): void {
  try {
    for (const key of [...Object.values(STORAGE_KEYS), LAST_USER_KEY]) window.localStorage.removeItem(key);
    for (const key of Object.keys(window.localStorage)) if (key.startsWith(QUIZ_RUN_PREFIX) || key.startsWith(FLASH_RUN_PREFIX)) window.localStorage.removeItem(key);
  } catch {
    /* storage unavailable: nothing was kept */
  }
}
