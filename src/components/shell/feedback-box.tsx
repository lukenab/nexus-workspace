"use client";

import { useMutation } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FEEDBACK_COPY } from "@/config/feedback";
import { useDatabaseOn } from "@/hooks/use-database-on";
import { ApiClientError } from "@/lib/api/client";
import { sendFeedback } from "@/lib/feedback-api";
import { useUi } from "@/stores/ui-store";

const MAX = 2000;

/** "Feedback Nexus": a few lines to the owner of the project. Only where there is a server to send them to. */
export function FeedbackBox() {
  const hasServer = useDatabaseOn();
  const notify = useUi((s) => s.notify);
  const pathname = usePathname();
  const [text, setText] = useState("");
  const send = useMutation({
    mutationFn: sendFeedback,
    onSuccess: () => {
      setText("");
      notify(FEEDBACK_COPY.thanks);
    },
    onError: (e) => notify(e instanceof ApiClientError ? e.message : FEEDBACK_COPY.failed),
  });
  if (!hasServer) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim() && !send.isPending) send.mutate({ message: text.trim(), page: pathname });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-1.5">
      <label htmlFor="nx-feedback" className="text-xs font-bold tracking-[.08em] text-muted">
        {FEEDBACK_COPY.label}
      </label>
      <textarea
        id="nx-feedback"
        rows={3}
        value={text}
        maxLength={MAX}
        onChange={(e) => setText(e.target.value)}
        placeholder={FEEDBACK_COPY.placeholder}
        className="w-full resize-none rounded-nav border border-card-line bg-card px-3 py-2.5 text-sm text-ink"
      />
      <Button type="submit" size="sm" variant="secondary" disabled={send.isPending || text.trim() === ""}>
        {send.isPending ? FEEDBACK_COPY.sending : FEEDBACK_COPY.send}
      </Button>
    </form>
  );
}
