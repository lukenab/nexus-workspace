"use client";

import { useQuery } from "@tanstack/react-query";
import { BarChart, type Bar } from "@/components/review/charts";
import { Button } from "@/components/ui/button";
import { ADMIN_COPY, DASHBOARD_COPY, SPOTIFY_DEV_LIMIT } from "@/config/admin";
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from "@/config/feedback";
import type { AdminPerson, AdminStats } from "@/db/repos/admin";
import type { FeedbackItem } from "@/db/repos/feedback";
import { fetchAdminDashboard } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("vi-VN");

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

function Meter({ ratio, danger }: { ratio: number; danger?: boolean }) {
  return (
    <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-track">
      <div className={cn("h-full rounded-full", danger ? "bg-danger" : "bg-(--lr-accent)")} style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%` }} />
    </div>
  );
}

/** 125 minutes = "2 giờ 5 phút"; under an hour just minutes. */
function minutesText(m: number): string {
  if (m < 60) return `${nf.format(m)} phút`;
  const h = Math.floor(m / 60);
  return m % 60 === 0 ? `${nf.format(h)} giờ` : `${nf.format(h)} giờ ${m % 60} phút`;
}

const amount = (feature: string, n: number) => (feature === "focus" ? minutesText(n) : nf.format(n));

/**
 * The first tab of the admin page: how many people, how many came back, new accounts per day, how much each feature is used, where the
 * feedback stands and who has the Gmail and Spotify trials. Counts only (the server gives nothing a person wrote).
 */
export function DashboardTab({ stats, people, feedback, onOpenFeedback }: { stats: AdminStats; people: AdminPerson[]; feedback: FeedbackItem[]; onOpenFeedback: () => void }) {
  const dash = useQuery({ queryKey: ["admin-dashboard"], queryFn: fetchAdminDashboard, retry: false, refetchOnWindowFocus: true });

  const bars: Bar[] = (dash.data?.signups ?? []).map((d, i, all) => ({
    key: d.day,
    label: (all.length - 1 - i) % 5 === 0 ? `${d.day.slice(8, 10)}/${d.day.slice(5, 7)}` : "",
    value: d.n,
    text: DASHBOARD_COPY.signupsTip(d.n),
    future: false,
    selected: false,
  }));
  const d30 = bars.reduce((sum, b) => sum + b.value, 0);
  const d7 = bars.slice(-7).reduce((sum, b) => sum + b.value, 0);
  const peak = Math.max(0, ...bars.map((b) => b.value));

  const usage = [...(dash.data?.usage ?? [])].sort((a, b) => b.people - a.people || b.total - a.total);

  const byStatus = Object.fromEntries(FEEDBACK_STATUSES.map((s) => [s.id, feedback.filter((f) => f.status === s.id).length]));
  const gmail = people.filter((p) => p.gmailBeta).length;
  const spotify = people.filter((p) => p.spotify).length;

  return (
    <>
      <section aria-label="Số liệu" className="grid grid-cols-1 gap-3 px-[22px] py-5 sm:grid-cols-3">
        <Tile label={ADMIN_COPY.tiles.total} value={stats.total} sub={ADMIN_COPY.tiles.totalSub(stats.joined7d)} />
        <Tile label={ADMIN_COPY.tiles.active1d} value={stats.active1d} sub={ADMIN_COPY.tiles.active1dSub(stats.active1d, stats.total)} />
        <Tile label={ADMIN_COPY.tiles.active7d} value={stats.active7d} sub={ADMIN_COPY.tiles.active7dSub(stats.active30d)} />
      </section>

      {dash.isError ? (
        <p role="alert" className="m-0 px-[22px] py-5 text-sm font-semibold text-danger">
          {dash.error instanceof ApiClientError ? dash.error.message : ADMIN_COPY.loadError}
        </p>
      ) : dash.isPending ? (
        <p className="m-0 px-[22px] py-5 text-sm text-muted">{DASHBOARD_COPY.loading}</p>
      ) : (
        <>
          <section aria-labelledby="nx-db-signups" className="flex flex-col gap-3 px-[22px] py-5 [--lr-accent:var(--accent)] dark:[--lr-accent:var(--focus)]">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="nx-db-signups" className="m-0 text-lg font-extrabold">
                {DASHBOARD_COPY.signupsTitle} <span className="text-sm font-semibold text-muted">{DASHBOARD_COPY.signupsRange}</span>
              </h2>
              <span className="text-[13px] text-muted tabular-nums">{DASHBOARD_COPY.signupsSum(d7, d30)}</span>
            </div>
            <BarChart bars={bars} max={peak} summary={DASHBOARD_COPY.signupsSummary(d30, peak)} />
          </section>

          <section aria-labelledby="nx-db-usage" className="flex flex-col gap-2 px-[22px] py-5 [--lr-accent:var(--accent)] dark:[--lr-accent:var(--focus)]">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 id="nx-db-usage" className="m-0 text-lg font-extrabold">
                {DASHBOARD_COPY.usageTitle}
              </h2>
              <span className="text-[13px] text-muted">{DASHBOARD_COPY.usageHint}</span>
            </div>
            <ul className="m-0 flex list-none flex-col divide-y divide-card-line p-0">
              {usage.map((u) => {
                const f = DASHBOARD_COPY.features[u.feature];
                return (
                  <li key={u.feature} className="flex flex-col gap-1.5 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-bold">{f.label}</span>
                      <span className="text-sm tabular-nums">
                        <strong className="font-extrabold">{amount(u.feature, u.total)}</strong>
                        {u.feature !== "focus" && <span className="ml-1.5 text-xs text-muted">{f.unit}</span>}
                      </span>
                    </div>
                    <Meter ratio={stats.total > 0 ? u.people / stats.total : 0} />
                    <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted tabular-nums">
                      <span>{DASHBOARD_COPY.peopleOf(u.people, stats.total)}</span>
                      {u.last7d > 0 && (
                        <span>
                          +{amount(u.feature, u.last7d)} {DASHBOARD_COPY.weekLabel}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}

      <div className="grid gap-0 divide-y divide-card-line md:grid-cols-2 md:divide-x md:divide-y-0">
        <section aria-labelledby="nx-db-feedback" className="flex flex-col gap-3 px-[22px] py-5">
          <div className="flex items-center justify-between gap-3">
            <h2 id="nx-db-feedback" className="m-0 text-lg font-extrabold">
              {DASHBOARD_COPY.feedbackTitle} <span className="text-sm font-semibold text-muted tabular-nums">({feedback.length})</span>
            </h2>
            <Button size="sm" onClick={onOpenFeedback}>
              {DASHBOARD_COPY.feedbackOpen}
            </Button>
          </div>
          {feedback.length === 0 ? (
            <p className="m-0 text-sm text-muted">{DASHBOARD_COPY.feedbackNone}</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {FEEDBACK_STATUSES.map((s) => (
                  <div key={s.id} className="flex flex-col rounded-card border border-card-line bg-card px-3 py-2">
                    <span className="text-xs font-bold text-muted">{s.label}</span>
                    <span className="text-[22px] leading-tight font-extrabold tabular-nums">{byStatus[s.id]}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="mb-1.5 text-xs font-bold text-muted">{DASHBOARD_COPY.feedbackByCategory}</div>
                <div className="flex flex-wrap gap-1.5">
                  {[...FEEDBACK_CATEGORIES, { id: "", label: "Chưa phân loại" }].map((c) => {
                    const n = feedback.filter((f) => f.category === c.id).length;
                    return n > 0 ? (
                      <span key={c.id} className="rounded-pill bg-track px-2.5 py-1 text-[12.5px] font-bold">
                        {c.label} <span className="tabular-nums opacity-70">{n}</span>
                      </span>
                    ) : null;
                  })}
                </div>
              </div>
            </>
          )}
        </section>

        <section aria-labelledby="nx-db-access" className="flex flex-col gap-3 px-[22px] py-5 [--lr-accent:var(--accent)] dark:[--lr-accent:var(--focus)]">
          <h2 id="nx-db-access" className="m-0 text-lg font-extrabold">
            {DASHBOARD_COPY.accessTitle}
          </h2>
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="font-bold">Gmail</span>
            <span className="tabular-nums">{DASHBOARD_COPY.gmailPeople(gmail)}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="font-bold">Spotify</span>
              <span className="tabular-nums">{DASHBOARD_COPY.spotifyPeople(spotify, SPOTIFY_DEV_LIMIT)}</span>
            </div>
            <Meter ratio={spotify / SPOTIFY_DEV_LIMIT} danger={spotify >= SPOTIFY_DEV_LIMIT} />
            <p className="m-0 text-xs text-muted">{spotify >= SPOTIFY_DEV_LIMIT ? DASHBOARD_COPY.spotifyFull : DASHBOARD_COPY.spotifyCapHint}</p>
          </div>
        </section>
      </div>
    </>
  );
}
