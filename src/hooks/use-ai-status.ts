"use client";

import { useEffect, useState } from "react";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { fetchAiStatus, type AiStatus } from "@/lib/ai-api";

/**
 * Whether the AI features can be used here and how many uses are left. `status` is null while it is being asked, and for good when
 * there is no server or the server has AI switched off: the screens then keep what they did before (sample items, no "Giải thích
 * thêm"). `refresh` asks again (after a use was taken or given back).
 */
export function useAiStatus(): { status: AiStatus | null; /** The first answer has come (or there is no server to ask). */ loaded: boolean; refresh: () => void } {
  const hasServer = useDatabaseOn();
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [asked, setAsked] = useState(false);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!hasServer) return;
    let live = true;
    fetchAiStatus()
      .then((next) => live && setStatus(next.enabled ? next : null))
      .catch(() => live && setStatus(null))
      .finally(() => live && setAsked(true));
    return () => {
      live = false;
    };
  }, [hasServer, round]);

  return { status, loaded: !hasServer || asked, refresh: () => setRound((n) => n + 1) };
}
