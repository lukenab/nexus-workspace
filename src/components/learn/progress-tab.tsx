import type { CSSProperties } from "react";
import { CHART_DAYS, LEARN_COPY } from "@/config/learn";
import { inSubject, isMastered, masteryBySubject, studyTimeText, weekSeries, weekTotals } from "@/lib/learn";
import type { Deck, ReviewLog } from "@/types/learn";
import type { Subject } from "@/types/subjects";

type Props = {
  decks: Deck[];
  log: ReviewLog;
  today: number;
  /** The subjects that are not archived. */
  subjects: Subject[];
  subject: string;
};

const BAR_MAX_PX = 96;

/** Tiến độ: four numbers, the last 7 days as bars, and how much is learnt in each subject. */
export function ProgressTab({ decks, log, today, subjects, subject }: Props) {
  const totals = weekTotals(log, today, subject);
  const bars = weekSeries(log, today, subject);
  const peak = Math.max(1, ...bars.map((b) => b.n));
  const mastery = masteryBySubject(decks, subjects, subject);
  const learnt = decks.filter((d) => inSubject(d.subjectId, subject)).reduce((n, d) => n + d.items.filter(isMastered).length, 0);
  const percent = totals.n > 0 ? `${Math.round((totals.right / totals.n) * 100)}%` : "—";

  const stats = [
    { label: `Đã ôn ${CHART_DAYS} ngày`, value: String(totals.n), unit: "mục" },
    { label: "Nhớ đúng", value: percent, unit: "" },
    { label: "Thời gian học", value: totals.n > 0 ? studyTimeText(totals.n) : "—", unit: "" },
    { label: "Đã thuộc", value: String(learnt), unit: "mục" },
  ];
  const chartLabel = `Số mục đã ôn ${CHART_DAYS} ngày qua: ${bars.map((b) => `${b.label} ${b.n}`).join(", ")}`;

  return (
    <div className="lr-body">
      <div className="lr-stats">
        {stats.map((s) => (
          <div key={s.label} className="lr-stat">
            <span className="text-[13px] font-bold text-muted">{s.label}</span>
            <span className="truncate text-[26px] leading-tight font-extrabold tabular-nums">
              {s.value}
              {s.unit && s.value !== "—" && <span className="text-sm font-semibold text-muted"> {s.unit}</span>}
            </span>
          </div>
        ))}
      </div>

      <div role="img" aria-label={chartLabel} className="lr-chart">
        {bars.map((b) => (
          <div key={b.day} className="lr-col" data-today={b.today}>
            <span aria-hidden="true">{b.n}</span>
            <i aria-hidden="true" style={{ height: `${Math.round((b.n / peak) * BAR_MAX_PX)}px` }} />
            <span aria-hidden="true">{b.label}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        <h2 className="lr-h">{LEARN_COPY.masteredBySubject}</h2>
        {mastery.length === 0 ? (
          <p className="m-0 py-4 text-[15px] text-muted">{LEARN_COPY.noDecks}</p>
        ) : (
          <div className="lr-list">
            {mastery.map((m) => (
              <div key={m.subject.id} className="lr-row lr-row--subj">
                <span className="lr-sub !text-ink">
                  <span aria-hidden="true" className="lr-dot" style={{ "--hc": m.subject.color } as CSSProperties} />
                  <span className="truncate font-bold">{m.subject.name}</span>
                </span>
                <div
                  className="lr-bar"
                  role="progressbar"
                  aria-label={`Đã thuộc ${m.subject.name}`}
                  aria-valuemin={0}
                  aria-valuemax={m.total}
                  aria-valuenow={m.done}
                  aria-valuetext={`${m.done} trên ${m.total} mục`}
                >
                  <i style={{ width: `${m.total ? (m.done / m.total) * 100 : 0}%` }} />
                </div>
                <span className="text-sm text-muted tabular-nums">
                  {m.done}/{m.total}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
