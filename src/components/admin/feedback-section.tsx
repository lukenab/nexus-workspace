"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MenuSelect } from "@/components/ui/menu-select";
import { ADMIN_COPY } from "@/config/admin";
import { FEEDBACK_CATEGORIES, FEEDBACK_COPY, FEEDBACK_STATUSES, type FeedbackCategory, type FeedbackStatus } from "@/config/feedback";
import { ICONS } from "@/config/icons";
import { MUSIC_ICONS } from "@/config/music";
import { NOTE_ICONS } from "@/config/notes";
import type { FeedbackItem } from "@/db/repos/feedback";
import { dateTimeText, fetchAdminFeedback, removeFeedback, updateFeedback } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { NO_FILTER, filterFeedback, isFiltering, pagesOf, statusCounts, type FeedbackFilter } from "@/lib/feedback-filter";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const KEY = ["admin-feedback"];
const FIELD = "min-h-10 min-w-0 rounded-xl border border-card-line bg-card px-3 text-[13px] text-ink";
const TAG = "inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-[11.5px] font-bold whitespace-nowrap";
/** Each status looks different at a glance: new is solid, in progress is amber, done is green and its text is dimmed. */
const STATUS_TAG: Record<FeedbackStatus, string> = {
  new: "border border-transparent bg-accent text-accent-ink",
  doing: "border border-star-line/60 bg-star/25 text-ink",
  done: "border border-live/50 text-live",
};

const errorText = (e: unknown) => (e instanceof ApiClientError ? e.message : ADMIN_COPY.loadError);
const categoryLabel = (id: FeedbackCategory) => FEEDBACK_CATEGORIES.find((c) => c.id === id)?.label ?? "";
const statusLabel = (id: FeedbackStatus) => FEEDBACK_STATUSES.find((s) => s.id === id)?.label ?? id;
const CATEGORY_CHOICES: { id: FeedbackCategory; label: string }[] = [{ id: "", label: FEEDBACK_COPY.uncategorized }, ...FEEDBACK_CATEGORIES];

/**
 * What people wrote with "Feedback Nexus". One line of tabs for the status (with how many are in each), one line to narrow it down (words,
 * category, page); on each message the status is a tag you press to change it (new, in progress, done look different), its category is
 * another tag, and its "⋯" holds the rest (category, delete). A change shows at once and is sent; if it fails it goes back.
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
          <input type="search" aria-label={FEEDBACK_COPY.searchLabel} placeholder={FEEDBACK_COPY.searchPlaceholder} value={filter.query} maxLength={100} onChange={(e) => set({ query: e.target.value })} className={cn(FIELD, "flex-[2_1_220px]")} />
          <MenuSelect<FeedbackFilter["category"]>
            label={FEEDBACK_COPY.categoryLabel}
            value={filter.category}
            onChange={(category) => set({ category })}
            options={[{ id: "all", label: FEEDBACK_COPY.allCategories }, ...FEEDBACK_CATEGORIES, { id: "", label: FEEDBACK_COPY.uncategorized }]}
            className="flex-[1_1_160px]"
          />
          <MenuSelect<string> label={FEEDBACK_COPY.pageLabel} value={filter.page} onChange={(page) => set({ page })} options={[{ id: "all", label: FEEDBACK_COPY.allPages }, ...pages.map((p) => ({ id: p, label: p }))]} className="flex-[1_1_160px]" />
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
                  <DropdownMenu>
                    <DropdownMenuTrigger aria-label={`${FEEDBACK_COPY.statusFor(f.email)}: ${statusLabel(f.status)}`} title={FEEDBACK_COPY.chooseStatus} className={cn(TAG, "cursor-pointer", STATUS_TAG[f.status])}>
                      {f.status === "done" && <Icon d={ICONS.check} size={11} strokeWidth={3} />}
                      {statusLabel(f.status)}
                      <Icon d={MUSIC_ICONS.chevron} size={11} strokeWidth={3} />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent aria-label={FEEDBACK_COPY.statusLabel} align="start" className="min-w-[180px]">
                      {FEEDBACK_STATUSES.map((s) => (
                        <DropdownMenuItem key={s.id} onClick={() => f.status !== s.id && sort.mutate({ id: f.id, status: s.id })} className="justify-between gap-3">
                          <span className="inline-flex items-center gap-2">
                            <span aria-hidden="true" className={cn("size-2.5 rounded-full", s.id === "new" && "bg-accent", s.id === "doing" && "bg-star", s.id === "done" && "bg-live")} />
                            {s.label}
                          </span>
                          {f.status === s.id && <Icon d={ICONS.check} size={14} />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  {f.category && <span className={cn(TAG, "bg-track text-ink")}>{categoryLabel(f.category)}</span>}
                </div>
                <p className={cn("m-0 text-sm leading-relaxed break-words whitespace-pre-wrap", f.status === "done" && "text-muted")}>{f.message}</p>
                <p className="m-0 mt-1 text-[13px] text-muted">
                  {f.name ? `${f.name} · ` : ""}
                  {f.email} · {dateTimeText(f.createdAt)}
                  {f.page ? ` · ${FEEDBACK_COPY.adminOn(f.page)}` : ""}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger aria-label={FEEDBACK_COPY.more(f.email)} title={FEEDBACK_COPY.sortTitle} className="grid size-10 shrink-0 place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover">
                  <Icon d={NOTE_ICONS.more} size={20} strokeWidth={3} />
                </DropdownMenuTrigger>
                <DropdownMenuContent aria-label={FEEDBACK_COPY.sortTitle} align="end" className="min-w-[200px]">
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      {FEEDBACK_COPY.categoryLabel}
                      <Icon d={NOTE_ICONS.back} size={14} className="rotate-180 text-muted" />
                    </DropdownMenuSubTrigger>
                    <DropdownMenuContent aria-label={FEEDBACK_COPY.categoryLabel} side="right" align="start" sideOffset={6} className="min-w-[180px]">
                      {CATEGORY_CHOICES.map((c) => (
                        <DropdownMenuItem key={c.id} onClick={() => f.category !== c.id && sort.mutate({ id: f.id, category: c.id })} className="justify-between gap-3">
                          <span className="min-w-0 truncate">{c.label}</span>
                          {f.category === c.id && <Icon d={ICONS.check} size={14} />}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenuSub>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="danger" onClick={() => drop.mutate(f.id)}>
                    {FEEDBACK_COPY.deleteItem}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
