"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ADMIN_COPY } from "@/config/admin";
import { FEEDBACK_CATEGORIES, FEEDBACK_COPY, FEEDBACK_STATUSES, type FeedbackCategory, type FeedbackStatus } from "@/config/feedback";
import { NOTE_ICONS } from "@/config/notes";
import type { FeedbackItem } from "@/db/repos/feedback";
import { dateTimeText, fetchAdminFeedback, removeFeedback, updateFeedback } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { NO_FILTER, filterFeedback, isFiltering, pagesOf, statusCounts, type FeedbackFilter } from "@/lib/feedback-filter";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const KEY = ["admin-feedback"];
const SELECT = "min-h-10 min-w-0 rounded-xl border border-card-line bg-card px-3 text-[13px] font-semibold text-ink";
const TAG = "rounded-pill px-2 py-0.5 text-[11px] font-bold whitespace-nowrap";
const STATUS_TAG: Record<FeedbackStatus, string> = {
  new: "bg-accent text-accent-ink",
  doing: "bg-track text-ink",
  done: "border border-card-line text-muted",
};

const errorText = (e: unknown) => (e instanceof ApiClientError ? e.message : ADMIN_COPY.loadError);
const categoryLabel = (id: FeedbackCategory) => FEEDBACK_CATEGORIES.find((c) => c.id === id)?.label ?? "";
const statusLabel = (id: FeedbackStatus) => FEEDBACK_STATUSES.find((s) => s.id === id)?.label ?? id;

/**
 * What people wrote with "Feedback Nexus". One line of tabs for the status (with how many are in each), one line to narrow it down (words,
 * category, page); each message shows its category and status as small tags, and its "⋯" holds the choices (sort it, delete it).
 * A change shows at once and is sent; if it fails it goes back.
 */
export function FeedbackSection() {
  const notify = useUi((s) => s.notify);
  const qc = useQueryClient();
  const feedback = useQuery({ queryKey: KEY, queryFn: fetchAdminFeedback, retry: false, refetchOnWindowFocus: true });
  const [filter, setFilter] = useState<FeedbackFilter>(NO_FILTER);
  const set = (patch: Partial<FeedbackFilter>) => setFilter((f) => ({ ...f, ...patch }));

  const drop = useMutation({
    mutationFn: removeFeedback,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      notify(FEEDBACK_COPY.adminRemoved);
    },
    onError: (e) => notify(errorText(e)),
  });
  const sort = useMutation({
    mutationFn: updateFeedback,
    onMutate: async (change) => {
      await qc.cancelQueries({ queryKey: KEY });
      const before = qc.getQueryData<FeedbackItem[]>(KEY);
      qc.setQueryData<FeedbackItem[]>(KEY, (list) => list?.map((f) => (f.id === change.id ? { ...f, ...(change.category !== undefined && { category: change.category }), ...(change.status !== undefined && { status: change.status }) } : f)));
      return { before };
    },
    onError: (e, _change, context) => {
      qc.setQueryData(KEY, context?.before);
      notify(errorText(e));
    },
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });

  const all = feedback.data ?? [];
  const shown = filterFeedback(all, filter);
  const pages = pagesOf(all);
  const counts = statusCounts(all, filter);

  if (feedback.isError) {
    const forbidden = feedback.error instanceof ApiClientError && (feedback.error.status === 403 || feedback.error.status === 401);
    return (
      <p role="alert" className="m-0 px-[22px] py-6 text-sm font-semibold text-danger">
        {forbidden ? ADMIN_COPY.forbidden : errorText(feedback.error)}
      </p>
    );
  }
  if (all.length === 0) return <p className="m-0 px-[22px] py-6 text-sm text-muted">{feedback.isPending ? ADMIN_COPY.loading : FEEDBACK_COPY.adminEmpty}</p>;

  return (
    <section aria-label={FEEDBACK_COPY.adminTitle} className="flex flex-col">
      <div className="flex flex-col gap-3 border-b border-card-line px-[22px] py-4">
        <div role="group" aria-label={FEEDBACK_COPY.statusLabel} className="flex flex-wrap items-center gap-1.5">
          {[{ id: "all" as const, label: FEEDBACK_COPY.allFilter }, ...FEEDBACK_STATUSES].map((s) => (
            <Button key={s.id} variant="segment" size="sm" aria-pressed={filter.status === s.id} onClick={() => set({ status: s.id })} className="gap-1.5 px-3.5 text-[13px]">
              {s.label}
              <span className="text-xs font-semibold tabular-nums opacity-70">{counts[s.id]}</span>
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="search" aria-label={FEEDBACK_COPY.searchLabel} placeholder={FEEDBACK_COPY.searchPlaceholder} value={filter.query} maxLength={100} onChange={(e) => set({ query: e.target.value })} className={cn(SELECT, "flex-[2_1_220px] font-normal")} />
          <select aria-label={FEEDBACK_COPY.categoryLabel} value={filter.category} onChange={(e) => set({ category: e.target.value as FeedbackFilter["category"] })} className={cn(SELECT, "flex-[1_1_150px]")}>
            <option value="all">{FEEDBACK_COPY.allCategories}</option>
            {FEEDBACK_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
            <option value="">{FEEDBACK_COPY.uncategorized}</option>
          </select>
          <select aria-label={FEEDBACK_COPY.pageLabel} value={filter.page} onChange={(e) => set({ page: e.target.value })} className={cn(SELECT, "flex-[1_1_150px]")}>
            <option value="all">{FEEDBACK_COPY.allPages}</option>
            {pages.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          {isFiltering(filter) && (
            <Button size="sm" onClick={() => setFilter(NO_FILTER)}>
              {FEEDBACK_COPY.clearFilters}
            </Button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="m-0 px-[22px] py-6 text-sm text-muted">{FEEDBACK_COPY.noMatch}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col divide-y divide-card-line p-0 px-[22px]">
          {shown.map((f) => (
            <li key={f.id} className="flex items-start gap-3 py-3.5">
              <div className="min-w-0 flex-auto">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <span className={cn(TAG, STATUS_TAG[f.status])}>{statusLabel(f.status)}</span>
                  {f.category && <span className={cn(TAG, "bg-track text-ink")}>{categoryLabel(f.category)}</span>}
                </div>
                <p className="m-0 text-sm leading-relaxed break-words whitespace-pre-wrap">{f.message}</p>
                <p className="m-0 mt-1 text-[13px] text-muted">
                  {f.name ? `${f.name} · ` : ""}
                  {f.email} · {dateTimeText(f.createdAt)}
                  {f.page ? ` · ${FEEDBACK_COPY.adminOn(f.page)}` : ""}
                </p>
              </div>
              <Popover>
                <PopoverTrigger aria-label={FEEDBACK_COPY.more(f.email)} title={FEEDBACK_COPY.sortTitle} className="grid size-10 shrink-0 place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover">
                  <Icon d={NOTE_ICONS.more} size={20} strokeWidth={3} />
                </PopoverTrigger>
                <PopoverContent aria-label={FEEDBACK_COPY.sortTitle} align="end" className="w-[260px] gap-2.5 p-3">
                  <label className="flex flex-col gap-1 text-xs font-bold text-muted">
                    {FEEDBACK_COPY.categoryLabel}
                    <select aria-label={FEEDBACK_COPY.categoryFor(f.email)} value={f.category} onChange={(e) => sort.mutate({ id: f.id, category: e.target.value as FeedbackCategory })} className={SELECT}>
                      <option value="">{FEEDBACK_COPY.uncategorized}</option>
                      {FEEDBACK_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-bold text-muted">
                    {FEEDBACK_COPY.statusLabel}
                    <select aria-label={FEEDBACK_COPY.statusFor(f.email)} value={f.status} onChange={(e) => sort.mutate({ id: f.id, status: e.target.value as FeedbackStatus })} className={SELECT}>
                      {FEEDBACK_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button size="sm" variant="danger" disabled={drop.isPending} aria-label={FEEDBACK_COPY.adminRemoveFor(f.email)} onClick={() => drop.mutate(f.id)} className="justify-start">
                    {FEEDBACK_COPY.adminRemove}
                  </Button>
                </PopoverContent>
              </Popover>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
