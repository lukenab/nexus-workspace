"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { ADMIN_COPY } from "@/config/admin";
import { NOTE_ICONS } from "@/config/notes";
import { FEEDBACK_COPY } from "@/config/feedback";
import type { AdminPerson } from "@/db/repos/admin";
import { dateTimeText, fetchAdminFeedback, fetchAdminOverview, inviteGuest, removeFeedback, removeGuest } from "@/lib/admin-api";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui-store";

const FIELD = "min-h-11 w-full rounded-xl border border-card-line bg-card px-3 text-sm text-ink";
const QUERY_KEY = ["admin-overview"];
const FEEDBACK_KEY = ["admin-feedback"];

const errorText = (e: unknown) => (e instanceof ApiClientError ? e.message : ADMIN_COPY.loadError);

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[13px] font-semibold text-muted">{label}</span>
      <span className="text-[30px] leading-none font-extrabold tabular-nums">{value}</span>
    </div>
  );
}

/** The owner's page: how many people there are, how many were here lately, and the guest list (who may sign in). */
export function AdminPage() {
  const notify = useUi((s) => s.notify);
  const qc = useQueryClient();
  const overview = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAdminOverview, retry: false, refetchOnWindowFocus: true });
  const feedback = useQuery({ queryKey: FEEDBACK_KEY, queryFn: fetchAdminFeedback, retry: false, refetchOnWindowFocus: true });
  const dropFeedback = useMutation({
    mutationFn: removeFeedback,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: FEEDBACK_KEY });
      notify(FEEDBACK_COPY.adminRemoved);
    },
    onError: (e) => notify(errorText(e)),
  });
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [gmailBeta, setGmailBeta] = useState(false);
  const [spotify, setSpotify] = useState(false);
  const [formError, setFormError] = useState("");

  const refresh = () => qc.invalidateQueries({ queryKey: QUERY_KEY });
  const invite = useMutation({
    mutationFn: inviteGuest,
    onSuccess: (_, v) => {
      void refresh();
      notify(ADMIN_COPY.invited(v.email.trim().toLowerCase()));
    },
    onError: (e) => notify(errorText(e)),
  });
  const remove = useMutation({
    mutationFn: removeGuest,
    onSuccess: (_, address) => {
      void refresh();
      notify(ADMIN_COPY.removed(address));
    },
    onError: (e) => notify(errorText(e)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setFormError("");
    invite.mutate(
      { email, gmailBeta, spotify, note: note.trim() },
      {
        onSuccess: () => (setEmail(""), setNote(""), setGmailBeta(false), setSpotify(false)),
        onError: (err) => setFormError(errorText(err)),
      },
    );
  };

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
  const statusOf = (p: AdminPerson) => (p.joinedAt ? ADMIN_COPY.status.here : ADMIN_COPY.status.waiting);

  return (
    <div className="nx-scroll flex min-h-0 flex-col overflow-y-auto">
      <div className="glass flex flex-col divide-y divide-card-line">
        <section aria-label="Số liệu" className="px-[22px] py-5">
          <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-x-4 gap-y-4">
            <Tile label={ADMIN_COPY.tiles.total} value={stats.total} />
            <Tile label={ADMIN_COPY.tiles.joined7d} value={stats.joined7d} />
            <Tile label={ADMIN_COPY.tiles.active1d} value={stats.active1d} />
            <Tile label={ADMIN_COPY.tiles.active7d} value={stats.active7d} />
            <Tile label={ADMIN_COPY.tiles.active30d} value={stats.active30d} />
          </div>
        </section>

        <section aria-labelledby="nx-ad-invite" className="flex flex-col gap-3 px-[22px] py-5">
          <h2 id="nx-ad-invite" className="m-0 text-lg font-extrabold">
            {ADMIN_COPY.inviteTitle}
          </h2>
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <label className="flex min-w-[220px] flex-[2_1_220px] flex-col gap-1.5 text-[13px] font-bold">
              {ADMIN_COPY.inviteEmail}
              <input type="email" required value={email} maxLength={254} onChange={(e) => (setEmail(e.target.value), setFormError(""))} aria-invalid={formError !== ""} autoComplete="off" className={FIELD} />
            </label>
            <label className="flex min-w-[160px] flex-[1_1_160px] flex-col gap-1.5 text-[13px] font-bold">
              {ADMIN_COPY.inviteNote}
              <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} className={FIELD} />
            </label>
            <Switch checked={gmailBeta} onCheckedChange={setGmailBeta} className="gap-2.5">
              <span className="text-sm font-semibold">{ADMIN_COPY.inviteGmail}</span>
            </Switch>
            <Switch checked={spotify} onCheckedChange={setSpotify} className="gap-2.5">
              <span className="text-sm font-semibold">{ADMIN_COPY.inviteSpotify}</span>
            </Switch>
            <Button type="submit" variant="primary" disabled={invite.isPending || email.trim() === ""}>
              {ADMIN_COPY.inviteButton}
            </Button>
          </form>
          {formError && (
            <p role="alert" className="m-0 text-[13px] text-danger">
              {formError}
            </p>
          )}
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
                    <div className="flex-[0_0_200px] text-[13px]">
                      <div className={cn("font-semibold", p.joinedAt ? "text-ink" : "text-muted")}>{statusOf(p)}</div>
                      {!p.listed && !isOwner && <div className="text-muted">{ADMIN_COPY.status.unlisted}</div>}
                      <div className="text-muted tabular-nums">
                        {ADMIN_COPY.columns.seen}: {p.lastSeenAt ? dateTimeText(p.lastSeenAt) : ADMIN_COPY.never}
                      </div>
                    </div>
                    <div className="ml-auto flex items-center justify-end gap-2">
                      {p.listed && (p.gmailBeta || p.spotify) && (
                        <span className="flex flex-wrap justify-end gap-1.5">
                          {p.gmailBeta && <span className="rounded-pill bg-track px-2 py-0.5 text-[11px] font-bold">{ADMIN_COPY.badges.gmail}</span>}
                          {p.spotify && <span className="rounded-pill bg-track px-2 py-0.5 text-[11px] font-bold">{ADMIN_COPY.badges.spotify}</span>}
                        </span>
                      )}
                      {p.listed || isOwner ? (
                        <Popover>
                          <PopoverTrigger aria-label={ADMIN_COPY.more(p.email)} title={ADMIN_COPY.more(p.email)} className="grid size-10 shrink-0 place-items-center rounded-full border border-card-line bg-card p-0 text-ink hover:bg-hover">
                            <Icon d={NOTE_ICONS.more} size={20} strokeWidth={3} />
                          </PopoverTrigger>
                          <PopoverContent aria-label={ADMIN_COPY.more(p.email)} align="end" className="w-[260px] gap-1 p-2">
                            {p.listed && (
                              <Switch checked={p.gmailBeta} onCheckedChange={(v) => invite.mutate({ email: p.email, gmailBeta: v })} aria-label={ADMIN_COPY.gmailToggle(p.email)} className="w-full justify-between gap-2 px-2">
                                <span className="text-sm font-semibold">{ADMIN_COPY.columns.gmail}</span>
                              </Switch>
                            )}
                            {isOwner ? (
                              <p className="m-0 px-2 py-2 text-[13px] text-muted">{ADMIN_COPY.ownerAlways}</p>
                            ) : (
                              <Switch checked={p.spotify} onCheckedChange={(v) => invite.mutate({ email: p.email, spotify: v })} aria-label={ADMIN_COPY.spotifyToggle(p.email)} className="w-full justify-between gap-2 px-2">
                                <span className="text-sm font-semibold">{ADMIN_COPY.columns.spotify}</span>
                              </Switch>
                            )}
                            {!isOwner && (
                              <Button size="sm" variant="danger" disabled={remove.isPending} aria-label={ADMIN_COPY.removeFor(p.email)} onClick={() => remove.mutate(p.email)} className="mt-1 justify-start">
                                {ADMIN_COPY.remove}
                              </Button>
                            )}
                          </PopoverContent>
                        </Popover>
                      ) : (
                        <Button size="sm" disabled={invite.isPending} aria-label={ADMIN_COPY.addFor(p.email)} onClick={() => invite.mutate({ email: p.email })}>
                          {ADMIN_COPY.addToList}
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="nx-ad-feedback" className="flex flex-col gap-2 px-[22px] py-5">
          <h2 id="nx-ad-feedback" className="m-0 text-lg font-extrabold">
            {FEEDBACK_COPY.adminTitle} <span className="text-sm font-semibold text-muted tabular-nums">({feedback.data?.length ?? 0})</span>
          </h2>
          {feedback.isError ? (
            <p role="alert" className="m-0 py-2 text-sm text-danger">
              {errorText(feedback.error)}
            </p>
          ) : !feedback.data || feedback.data.length === 0 ? (
            <p className="m-0 py-2 text-sm text-muted">{feedback.isPending ? ADMIN_COPY.loading : FEEDBACK_COPY.adminEmpty}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col divide-y divide-card-line p-0">
              {feedback.data.map((f) => (
                <li key={f.id} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-3">
                  <div className="min-w-0 flex-[1_1_320px]">
                    <p className="m-0 text-sm leading-relaxed break-words whitespace-pre-wrap">{f.message}</p>
                    <p className="m-0 mt-1 text-[13px] text-muted">
                      {f.name ? `${f.name} · ` : ""}
                      {f.email} · {dateTimeText(f.createdAt)}
                      {f.page ? ` · ${FEEDBACK_COPY.adminOn(f.page)}` : ""}
                    </p>
                  </div>
                  <Button size="sm" variant="danger" disabled={dropFeedback.isPending} aria-label={FEEDBACK_COPY.adminRemoveFor(f.email)} onClick={() => dropFeedback.mutate(f.id)}>
                    {FEEDBACK_COPY.adminRemove}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
