"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SettingRow } from "@/components/settings/setting-row";
import { Button } from "@/components/ui/button";
import { SHARE_COPY } from "@/config/shares";
import { fetchBlocks, unblockRemote, type Blocked } from "@/lib/shares-api";
import { useUi } from "@/stores/ui-store";

/**
 * "Người đã chặn" in Cài đặt → Tài khoản: the people this person pressed "Chặn người gửi" for, each with a button to let them send again. It is not there when nobody is blocked
 * (or while the list is loading or cannot be read), so a person who never blocks anybody never sees it.
 */
export function BlockedSenders() {
  const client = useQueryClient();
  const notify = useUi((s) => s.notify);
  const list = useQuery({ queryKey: ["share-blocks"], queryFn: fetchBlocks, retry: false, staleTime: 30_000 });
  const remove = useMutation({
    mutationFn: (b: Blocked) => unblockRemote(b.id),
    onSuccess: (_, b) => {
      void client.invalidateQueries({ queryKey: ["share-blocks"] });
      notify(SHARE_COPY.unblocked(b.name));
    },
    onError: () => {
      void client.invalidateQueries({ queryKey: ["share-blocks"] });
      notify(SHARE_COPY.answerFailed);
    },
  });
  const blocks = list.data ?? [];
  if (blocks.length === 0) return null;
  return (
    <SettingRow id="nx-r-blk" title={SHARE_COPY.blockedTitle} description={SHARE_COPY.blockedText} controlClassName="flex-col items-stretch">
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
        {blocks.map((b) => (
          <li key={b.id} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-sm font-semibold">{b.name || SHARE_COPY.anonymous}</span>
            <Button size="sm" className="min-h-11 shrink-0 px-3" aria-label={SHARE_COPY.unblockLabel(b.name)} disabled={remove.isPending} onClick={() => remove.mutate(b)}>
              {SHARE_COPY.unblock}
            </Button>
          </li>
        ))}
      </ul>
    </SettingRow>
  );
}
