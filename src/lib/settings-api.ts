import { apiFetch } from "@/lib/api/client";
import type { AccountSettings } from "@/lib/settings-sync";

/** The settings of the person that follow them to any device: only the keys they have set (nothing yet: `{}`). */
export const fetchSettings = async () => (await apiFetch<{ settings: Partial<AccountSettings> }>("/api/settings")).settings;
export const saveSettingsRemote = (settings: AccountSettings) => apiFetch<{ settings: Partial<AccountSettings> }>("/api/settings", { method: "PUT", body: settings });
