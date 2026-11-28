"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ADMIN_COPY } from "@/config/admin";
import { FEEDBACK_CATEGORIES, FEEDBACK_COPY, FEEDBACK_STATUSES, type FeedbackCategory, type FeedbackStatus } from "@/config/feedback";
import type { FeedbackItem } from "@/db/repos/feedback";
import { dateTimeText, fetchAdminFeedback, removeFeedback, updateFeedback } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { NO_FILTER, filterFeedback, isFiltering, pagesOf, type FeedbackFilter } from "@/lib/feedback-filter";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const KEY = ["admin-feedback"];
const SELECT = "min-h-9 rounded-xl border border-card-line bg-card px-2.5 text-[13px] font-semibold text-ink";
const FIELD = "min-h-9 min-w-0 rounded-xl border border-card-line bg-card px-3 text-[13px] text-ink";

const errorText = (e: unknown) => (e instanceof ApiClientError ? e.message : ADMIN_COPY.loadError);

function Chips<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1.5">
      <span className="mr-0.5 text-xs font-bold text-muted">{label}</span>
      {options.map((o) => (
        <Button key={o.id} variant="segment" size="sm" aria-pressed={value === o.id} onClick={() => onChange(o.id)} className="px-3 text-[13px]">
          {o.label}
        </Button>
      ))}
    </div>
  );
}

/**
 * What people wrote with "Feedback Nexus": filter them (status, category, page, words), and sort each one (a category and where the
 * owner is with it). A change shows at once and is sent; if it fails it goes back.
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

  return (
    <section aria-labelledby="nx-ad-feedback" className="flex flex-col gap-3 px-[22px] py-5">
      <h2 id="nx-ad-feedback" className="m-0 text-lg font-extrabold">
        {FEEDBACK_COPY.adminTitle} <span className="text-sm font-semibold text-muted tabular-nums">({FEEDBACK_COPY.count(shown.length, all.length)})</span>
      </h2>

      {feedback.isError ? (
        <p role="alert" className="m-0 py-2 text-sm text-danger">
          {errorText(feedback.error)}
        </p>
      ) : all.length === 0 ? (
        <p className="m-0 py-2 text-sm text-muted">{feedback.isPending ? ADMIN_COPY.loading : FEEDBACK_COPY.adminEmpty}</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <Chips<FeedbackStatus | "all"> label={FEEDBACK_COPY.statusLabel} value={filter.status} onChange={(status) => set({ status })} options={[{ id: "all", label: FEEDBACK_COPY.allFilter }, ...FEEDBACK_STATUSES]} />
            <Chips<FeedbackCategory | "all"> label={FEEDBACK_COPY.categoryLabel} value={filter.category} onChange={(category) => set({ category })} options={[{ id: "all", label: FEEDBACK_COPY.allFilter }, ...FEEDBACK_CATEGORIES, { id: "", label: FEEDBACK_COPY.uncategorized }]} />
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-muted">
                {FEEDBACK_COPY.pageLabel}
                <select value={filter.page} onChange={(e) => set({ page: e.target.value })} className={SELECT}>
                  <option value="all">{FEEDBACK_COPY.allFilter}</option>
                  {pages.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <input type="search" aria-label={FEEDBACK_COPY.searchLabel} placeholder={FEEDBACK_COPY.searchPlaceholder} value={filter.query} maxLength={100} onChange={(e) => set({ query: e.target.value })} className={cn(FIELD, "w-full max-w-[320px] flex-[1_1_220px]")} />
              {isFiltering(filter) && (
                <Button size="sm" onClick={() => setFilter(NO_FILTER)}>
                  {FEEDBACK_COPY.clearFilters}
                </Button>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="m-0 py-2 text-sm text-muted">{FEEDBACK_COPY.noMatch}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-card-line p-0">
              {shown.map((f) => (
                <li key={f.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-[1_1_320px]">
                    <p className="m-0 text-sm leading-relaxed break-words whitespace-pre-wrap">{f.message}</p>
                    <p className="m-0 mt-1 text-[13px] text-muted">
                      {f.name ? `${f.name} · ` : ""}
                      {f.email} · {dateTimeText(f.createdAt)}
                      {f.page ? ` · ${FEEDBACK_COPY.adminOn(f.page)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <select aria-label={FEEDBACK_COPY.categoryFor(f.email)} value={f.category} onChange={(e) => sort.mutate({ id: f.id, category: e.target.value as FeedbackCategory })} className={SELECT}>
                      <option value="">{FEEDBACK_COPY.uncategorized}</option>
                      {FEEDBACK_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <select aria-label={FEEDBACK_COPY.statusFor(f.email)} value={f.status} onChange={(e) => sort.mutate({ id: f.id, status: e.target.value as FeedbackStatus })} className={SELECT}>
                      {FEEDBACK_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <Button size="sm" variant="danger" disabled={drop.isPending} aria-label={FEEDBACK_COPY.adminRemoveFor(f.email)} onClick={() => drop.mutate(f.id)}>
                      {FEEDBACK_COPY.adminRemove}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
