"use client";

import Link from "next/link";
import { Icon } from "@/components/icon";
import { NEXA_BANDS, NEXA_COPY, NEXA_ICON, NEXA_NAME, NEXA_TAGLINE } from "@/config/nexa";
import { ICONS } from "@/config/icons";
import { hrefWithParam } from "@/hooks/use-url-param";
import type { NexaPart, NexaSummary } from "@/lib/nexa";

const RING = 2 * Math.PI * 30;

/** The score of the day as a ring with the number in it. */
function ScoreRing({ score, label }: { score: number | null; label: string }) {
  return (
    <div className="relative grid size-[76px] shrink-0 place-items-center" role="img" aria-label={score === null ? NEXA_COPY.noScore : `${NEXA_COPY.scoreLabel}: ${score} trên 100, ${label}`}>
      <svg viewBox="0 0 72 72" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <circle cx="36" cy="36" r="30" fill="none" strokeWidth="7" className="stroke-track" />
        {score !== null && (
          <circle cx="36" cy="36" r="30" fill="none" strokeWidth="7" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={RING * (1 - score / 100)} className="stroke-accent transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none" />
        )}
      </svg>
      <span className="text-[22px] leading-none font-extrabold tabular-nums">{score === null ? "–" : score}</span>
    </div>
  );
}

/** One part of the score: its name, what it is made of, and a bar. A part with nothing to measure today is dimmed. */
function PartRow({ part }: { part: NexaPart }) {
  const off = part.value === null;
  return (
    <li className={off ? "opacity-60" : undefined}>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="font-bold">{NEXA_COPY.partLabels[part.id]}</span>
        <span className="min-w-0 truncate text-muted tabular-nums">{part.detail}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-track" role="presentation">
        <div className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.round((part.value ?? 0) * 100)}%` }} />
      </div>
    </li>
  );
}

/** The content of the Nexa popover: the headline, the score and its four parts, a few lines in words, what was finished, and what to do next. */
export function NexaPanel({ summary }: { summary: NexaSummary }) {
  const bandLabel = summary.band ? NEXA_BANDS.find((b) => b.id === summary.band)?.label : null;

  return (
    <section aria-labelledby="nx-nexa-h" className="flex flex-col gap-4 p-[18px]">
      <header className="flex items-start gap-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-ink">
          <Icon d={NEXA_ICON} size={18} strokeWidth={1.8} />
        </span>
        <div className="min-w-0">
          <h2 id="nx-nexa-h" className="m-0 text-base leading-tight font-extrabold">
            {NEXA_NAME} · {NEXA_COPY.subtitle[summary.mode]}
          </h2>
          <p className="m-0 text-xs text-muted">{NEXA_NAME}, {NEXA_TAGLINE}</p>
        </div>
      </header>

      {summary.empty ? (
        <p className="m-0 text-sm leading-relaxed text-muted">{NEXA_COPY.empty}</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <ScoreRing score={summary.score} label={bandLabel ?? ""} />
            <div className="min-w-0">
              <p className="m-0 text-[15px] leading-snug font-extrabold">{summary.headline}</p>
              {bandLabel && (
                <p className="mt-1 mb-0 text-xs font-bold text-muted">
                  {NEXA_COPY.scoreLabel}: {bandLabel}
                </p>
              )}
            </div>
          </div>

          <ul className="m-0 flex list-none flex-col gap-2.5 p-0" aria-label="Các phần của điểm ngày">
            {summary.parts.map((p) => (
              <PartRow key={p.id} part={p} />
            ))}
          </ul>

          <ul className="m-0 flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] leading-snug">
            {summary.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          {summary.doneTitles.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <h3 className="m-0 text-xs font-extrabold tracking-[.04em] text-muted uppercase">{NEXA_COPY.doneHeading}</h3>
              <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13.5px]">
                {summary.doneTitles.map((title) => (
                  <li key={title} className="flex items-center gap-2">
                    <Icon d={ICONS.check} size={14} strokeWidth={2.6} className="shrink-0 text-live" />
                    <span className="min-w-0 truncate">{title}</span>
                  </li>
                ))}
                {summary.doneCount > summary.doneTitles.length && <li className="pl-[22px] text-xs text-muted">và {summary.doneCount - summary.doneTitles.length} việc khác</li>}
              </ul>
            </div>
          )}

          {summary.next.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <h3 className="m-0 text-xs font-extrabold tracking-[.04em] text-muted uppercase">{NEXA_COPY.nextHeading}</h3>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {summary.next.map((t) => (
                  <li key={t.id}>
                    <Link
                      href={hrefWithParam("/plan", "task", t.id)}
                      className="flex min-h-10 items-center rounded-[10px] px-2.5 text-[13.5px] font-semibold text-ink no-underline hover:bg-track"
                    >
                      <span className="min-w-0 truncate">{t.title || "Việc chưa đặt tên"}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <p className="m-0 border-t border-card-line pt-3 text-xs leading-snug text-muted">{NEXA_COPY.howItWorks}</p>
    </section>
  );
}
