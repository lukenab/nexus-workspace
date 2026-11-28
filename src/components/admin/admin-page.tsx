"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, useSyncExternalStore } from "react";
import { FeedbackSection } from "@/components/admin/feedback-section";
import { Icon } from "@/components/icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ADMIN_COPY } from "@/config/admin";
import { NOTE_ICONS } from "@/config/notes";
import { dateTimeText, fetchAdminFeedback, fetchAdminOverview, setGuestAccess } from "@/lib/admin-api";
import { readAnalyticsChoice, subscribeAnalyticsChoice, writeAnalyticsChoice } from "@/lib/analytics";
import { ApiClientError } from "@/lib/api/client";
import { useUi } from "@/stores/ui-store";

const QUERY_KEY = ["admin-overview"];
type AdminTab = "users" | "feedback";

const errorText = (e: unknown) => (e instanceof ApiClientError ? e.message : ADMIN_COPY.loadError);

/** One number on its own card (like the numbers of Nhìn lại): the label, the number, and a smaller line with what goes with it. */
function Tile({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5 rounded-card border border-card-line bg-card p-3.5">
      <span className="text-[13px] font-bold text-muted">{label}</span>
      <span className="text-[26px] leading-tight font-extrabold tabular-nums">{value}</span>
      <span className="text-[12.5px] leading-snug text-muted">{sub}</span>
    </div>
  );
}

/**
 * "Do not count this browser": the owner's own visits are not visitors. The first time the owner opens this page in a browser it is
 * switched on (only the owner gets here), and this switch undoes it or does it again.
 */
function ExcludeThisBrowser() {
  const choice = useSyncExternalStore(subscribeAnalyticsChoice, readAnalyticsChoice, () => "unset" as const);
  useEffect(() => {
    if (choice === "unset") writeAnalyticsChoice(true);
  }, [choice]);
  return (
    <Switch checked={choice !== "on"} onCheckedChange={(v) => writeAnalyticsChoice(v)} className="w-full justify-between gap-3">
      <span className="min-w-0 flex-auto text-sm font-semibold">{ADMIN_COPY.excludeBrowser}</span>
    </Switch>
  );
}

/** The owner's page: how many people there are, how many were here lately, and who may use the Gmail trial and Spotify. */
export function AdminPage() {
  const notify = useUi((s) => s.notify);
  const qc = useQueryClient();
  const overview = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAdminOverview, retry: false, refetchOnWindowFocus: true });
  const [tab, setTab] = useState<AdminTab>("users");
  // the same query as the list on the Góp ý tab (one request): here it gives the number of messages still new, shown on the tab
  const feedback = useQuery({ queryKey: ["admin-feedback"], queryFn: fetchAdminFeedback, retry: false, refetchOnWindowFocus: true });
  const refresh = () => qc.invalidateQueries({ queryKey: QUERY_KEY });
  const setAccess = useMutation({
    mutationFn: setGuestAccess,
    onSuccess: (_, v) => {
      void refresh();
      notify(ADMIN_COPY.saved(v.email));
    },
    onError: (e) => notify(errorText(e)),
  });

  if (overview.isPending) return <p className="glass m-0 px-6 py-8 text-[15px] text-muted">{ADMIN_COPY.loading}</p>;
  if (overview.isError) {
    const forbidden = overview.error instanceof ApiClientError && (overview.error.status === 403 || overview.error.status === 401);
    return (
      <p role="alert" className="glass m-0 px-6 py-8 text-[15px] font-semibold">
        {forbidden ? ADMIN_COPY.forbidden : errorText(overview.error)}
      </p>
    );
  }

  const { stats, people, ownerEmail } = overview.data;

  const unread = (feedback.data ?? []).filter((f) => f.status === "new").length;

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as AdminTab)} className="nx-scroll flex min-h-0 flex-col gap-3 overflow-y-auto">
      <TabsList aria-label={ADMIN_COPY.tabsLabel} className="flex w-fit gap-0.5 rounded-[20px] border border-card-line bg-card p-[3px]">
        <TabsTrigger value="users" className="min-h-[34px] w-auto gap-0 rounded-[17px] px-4 text-[13px] font-bold">
          {ADMIN_COPY.tabs.users}
        </TabsTrigger>
        <TabsTrigger value="feedback" className="min-h-[34px] w-auto gap-1.5 rounded-[17px] px-4 text-[13px] font-bold">
          {ADMIN_COPY.tabs.feedback}
          {unread > 0 && <span className="rounded-pill bg-accent px-1.5 text-[11px] leading-[18px] font-bold text-accent-ink tabular-nums">{unread}</span>}
        </TabsTrigger>
      </TabsList>

      <TabsContent value="users" className="glass flex flex-col divide-y divide-card-line">
        <section aria-label="Số liệu" className="grid grid-cols-1 gap-3 px-[22px] py-5 sm:grid-cols-3">
          <Tile label={ADMIN_COPY.tiles.total} value={stats.total} sub={ADMIN_COPY.tiles.totalSub(stats.joined7d)} />
          <Tile label={ADMIN_COPY.tiles.active1d} value={stats.active1d} sub={ADMIN_COPY.tiles.active1dSub(stats.active1d, stats.total)} />
          <Tile label={ADMIN_COPY.tiles.active7d} value={stats.active7d} sub={ADMIN_COPY.tiles.active7dSub(stats.active30d)} />
        </section>

        <section aria-label={ADMIN_COPY.excludeBrowser} className="px-[22px] py-1">
          <ExcludeThisBrowser />
        </section>

        <section aria-labelledby="nx-ad-people" className="flex flex-col gap-2 px-[22px] py-5">
          <h2 id="nx-ad-people" className="m-0 text-lg font-extrabold">
            {ADMIN_COPY.peopleTitle} <span className="text-sm font-semibold text-muted tabular-nums">({people.length})</span>
          </h2>
          {people.length === 0 ? (
            <p className="m-0 py-4 text-sm text-muted">{ADMIN_COPY.empty}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-card-line p-0">
              {people.map((p) => {
                const isOwner = p.email === ownerEmail;
                return (
                  <li key={p.email} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                    <div className="min-w-0 flex-[1_1_240px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="min-w-0 truncate text-sm font-bold">{p.email}</span>
                        {isOwner && <span className="rounded-pill bg-accent px-2 py-0.5 text-[11px] font-bold text-accent-ink">{ADMIN_COPY.owner}</span>}
                      </div>
                      {p.note && <div className="mt-0.5 truncate text-[13px] text-muted">{p.note}</div>}
                    </div>
                    <div className="text-[13px] whitespace-nowrap">
                      {!p.joinedAt && <div className="font-semibold text-muted">{ADMIN_COPY.status.waiting}</div>}
                      <div className="text-muted tabular-nums">
                        {ADMIN_COPY.columns.seen}: {p.lastSeenAt ? dateTimeText(p.lastSeenAt) : ADMIN_COPY.never}
                      </div>
                    </div>
                    <div className="ml-auto flex items-center justify-end gap-2">
                      {/* a slot of its own, so "Dùng gần nhất" stays in the same place whether or not there are badges */}
                      <span className="flex flex-wrap justify-end gap-1.5 sm:w-[8.5rem]">
                        {p.gmailBeta && <span className="rounded-pill bg-track px-2 py-0.5 text-[11px] font-bold">{ADMIN_COPY.badges.gmail}</span>}
                        {p.spotify && <span className="rounded-pill bg-track px-2 py-0.5 text-[11px] font-bold">{ADMIN_COPY.badges.spotify}</span>}
                      </span>
                      {isOwner ? (
                        <span aria-hidden="true" className="size-10 shrink-0" />
                      ) : (
                        <Popover>
                          <PopoverTrigger aria-label={ADMIN_COPY.more(p.email)} title={ADMIN_COPY.more(p.email)} className="grid size-10 shrink-0 place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover">
                            <Icon d={NOTE_ICONS.more} size={20} strokeWidth={3} />
                          </PopoverTrigger>
                          <PopoverContent aria-label={ADMIN_COPY.more(p.email)} align="end" className="w-[260px] gap-1 p-2">
                            <Switch checked={p.gmailBeta} onCheckedChange={(v) => setAccess.mutate({ email: p.email, gmailBeta: v })} aria-label={ADMIN_COPY.gmailToggle(p.email)} className="w-full justify-between gap-2 px-2">
                              <span className="text-sm font-semibold">{ADMIN_COPY.columns.gmail}</span>
                            </Switch>
                            <Switch checked={p.spotify} onCheckedChange={(v) => setAccess.mutate({ email: p.email, spotify: v })} aria-label={ADMIN_COPY.spotifyToggle(p.email)} className="w-full justify-between gap-2 px-2">
                              <span className="text-sm font-semibold">{ADMIN_COPY.columns.spotify}</span>
                            </Switch>
                          </PopoverContent>
                        </Popover>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </TabsContent>

      <TabsContent value="feedback" className="glass flex flex-col">
        <FeedbackSection />
      </TabsContent>
    </Tabs>
  );
}
