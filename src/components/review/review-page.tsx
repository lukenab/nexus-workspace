"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, type CSSProperties } from "react";
import { BarChart, Donut, type Bar } from "@/components/review/charts";
import { Icon } from "@/components/icon";
import { ICONS } from "@/config/icons";
import { useReviewData } from "@/hooks/use-review";
import { hrefWithParam } from "@/hooks/use-url-param";
import { dayLabel } from "@/lib/habits";
import {
  buildReview,
  dayStat,
  deltaText,
  durationText,
  percent,
  periodLabel,
  periodName,
  periodOf,
  periodYear,
  reviewSentence,
  shiftAnchor,
  type DayStat,
  type Review,
  type ReviewMetric,
  type ReviewRange,
} from "@/lib/review";
import { addDays, weekdayIndex } from "@/lib/streak";
import { cn } from "@/lib/utils";

const RANGES: { id: ReviewRange; label: string }[] = [
  { id: "day", label: "Ngày" },
  { id: "week", label: "Tuần" },
  { id: "month", label: "Tháng" },
];
const WEEKDAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const KEEP_DAYS = 60;
/** How many rows of the list show before "Xem thêm": about as tall as the chart and the ring beside it. */
const LIST_ROWS = 10;

const parseRange = (v: string | null): ReviewRange => (v === "day" || v === "week" || v === "month" ? v : "week");

type Tile = { id: ReviewMetric; label: string; value: string; sub: string; delta: string };

function tilesOf(r: Review, against: string): Tile[] {
  const t = r.totals;
  const p = r.previous;
  const vs = (d: string) => (d ? `${d} so với ${against}` : `Như ${against}`);
  return [
    { id: "tasks", label: "Việc đã hoàn thành", value: String(t.tasksDone), sub: t.tasksDone === 1 ? "việc đã hoàn thành" : "việc đã hoàn thành", delta: vs(deltaText(t.tasksDone, p.tasksDone)) },
    {
      id: "habits",
      label: "Thói quen",
      value: percent(t.habitRate),
      sub: t.habitsDue > 0 ? `${t.habitsDone}/${t.habitsDue} lượt đã làm` : "chưa có thói quen đến hạn",
      delta: t.habitRate !== null && p.habitRate !== null ? vs(deltaText(t.habitRate * 100, p.habitRate * 100, "%")) : "",
    },
    { id: "learn", label: "Ôn tập", value: `${t.cards}`, sub: t.cards > 0 ? `thẻ · nhớ đúng ${percent(t.accuracy)}` : "thẻ đã ôn", delta: vs(deltaText(t.cards, p.cards)) },
    { id: "focus", label: "Tập trung", value: t.focus > 0 ? durationText(t.focus) : "0 phút", sub: r.focus.goalDays > 0 ? `${r.focus.goalDays} ngày đạt mục tiêu` : "chưa ngày nào đạt mục tiêu", delta: vs(deltaText(t.focus, p.focus, " phút")) },
  ];
}

const barOf = (metric: ReviewMetric, d: DayStat): { value: number; text: string } => {
  if (metric === "tasks") return { value: d.tasksDone, text: `${d.tasksDone} việc xong` };
  if (metric === "habits") return { value: d.habitsDue > 0 ? Math.round((d.habitsDone / d.habitsDue) * 100) : 0, text: `${d.habitsDone}/${d.habitsDue} thói quen` };
  if (metric === "learn") return { value: d.cards, text: `${d.cards} thẻ` };
  return { value: d.focus, text: durationText(d.focus) };
};

const CHART_TITLE: Record<ReviewMetric, string> = { tasks: "Việc đã hoàn thành trong ngày", habits: "Thói quen đã làm trong ngày", learn: "Thẻ đã ôn trong ngày", focus: "Phút tập trung trong ngày" };
const LIST_TITLE: Record<ReviewMetric, string> = { tasks: "Tất cả việc", habits: "Tất cả thói quen", learn: "Tất cả môn", focus: "Tất cả ngày tập trung" };
const LIST_NOUN: Record<ReviewMetric, string> = { tasks: "việc", habits: "thói quen", learn: "môn", focus: "ngày" };

function Empty({ children }: { children: string }) {
  return <p className="m-0 py-8 text-center text-[14px] text-muted">{children}</p>;
}

function Meter({ ratio, color }: { ratio: number; color?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-track" aria-hidden="true">
      <div className="h-full rounded-full bg-(--lr-accent)" style={{ width: `${Math.round(Math.max(0, Math.min(1, ratio)) * 100)}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

function Dot({ color }: { color: string | null }) {
  return <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-muted" style={color ? ({ background: color } as CSSProperties) : undefined} />;
}

/** "Tất cả việc" (or thói quen, môn, ngày): what is behind the numbers, a row each, the first ten and "Xem thêm"; the rows that point at something open it. */
function Results({ metric, r, goal }: { metric: ReviewMetric; r: Review; goal: number }) {
  const [showAll, setShowAll] = useState(false);
  const total = { tasks: r.tasks.rows.length, habits: r.habits.rows.length, learn: r.learn.rows.length, focus: r.focus.rows.length }[metric];
  const cut = <T,>(rows: T[]) => (showAll ? rows : rows.slice(0, LIST_ROWS));
  const more =
    total > LIST_ROWS ? (
      <button type="button" className="lr-ghost mt-1 self-start" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
        {showAll ? "Thu gọn" : `Xem thêm ${total - LIST_ROWS} ${LIST_NOUN[metric]}`}
      </button>
    ) : null;
  const row = "flex items-center gap-3 rounded-[12px] px-2.5 py-2 text-[14px] text-ink no-underline";
  if (metric === "tasks") {
    if (r.tasks.rows.length === 0) return <Empty>Không có việc nào trong khoảng này.</Empty>;
    return (
      <div className="flex flex-col">
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
        {cut(r.tasks.rows).map((t) => (
          <li key={t.id}>
            <Link href={hrefWithParam("/plan", "task", t.id)} className={cn(row, "hover:bg-hover")}>
              <span aria-hidden="true" className={cn("grid size-5 shrink-0 place-items-center rounded-full", t.state === "done" ? "bg-(--lr-accent) text-accent-ink" : "border-2 border-soft")}>
                {t.state === "done" && <Icon d={ICONS.check} size={12} strokeWidth={3} />}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">{t.title || "Việc chưa đặt tên"}</span>
              <span className="shrink-0 text-xs text-muted tabular-nums">
                {t.state === "done" ? "Xong" : "Hạn"} {dayLabel(t.day)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {more}
      </div>
    );
  }
  if (metric === "habits") {
    if (r.habits.rows.length === 0) return <Empty>Chưa có thói quen nào đến hạn trong khoảng này.</Empty>;
    return (
      <div className="flex flex-col">
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {cut(r.habits.rows).map((h) => (
          <li key={h.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-2.5 py-2 text-[14px]">
            <Dot color={h.color} />
            <span className="truncate font-semibold">{h.name}</span>
            <span className="text-xs text-muted tabular-nums">
              {h.done}/{h.total} ngày
            </span>
            <span />
            <div className="col-span-2">
              <Meter ratio={h.done / h.total} color={h.color} />
            </div>
          </li>
        ))}
      </ul>
      {more}
      </div>
    );
  }
  if (metric === "learn") {
    if (r.learn.rows.length === 0) return <Empty>Chưa ôn thẻ nào trong khoảng này.</Empty>;
    return (
      <div className="flex flex-col">
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {cut(r.learn.rows).map((s) => (
          <li key={s.subjectId} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-2.5 py-2 text-[14px]">
            <Dot color={s.color} />
            <span className="truncate font-semibold">{s.name}</span>
            <span className="text-xs text-muted tabular-nums">
              {s.n} thẻ · {Math.round((s.right / s.n) * 100)}%
            </span>
            <span />
            <div className="col-span-2">
              <Meter ratio={s.right / s.n} color={s.color ?? undefined} />
            </div>
          </li>
        ))}
      </ul>
      {more}
      </div>
    );
  }
  if (r.focus.rows.length === 0) return <Empty>Chưa có phiên tập trung nào trong khoảng này.</Empty>;
  return (
    <div className="flex flex-col">
    <ul className="m-0 flex list-none flex-col gap-1 p-0">
      {cut(r.focus.rows).map((f) => (
        <li key={f.key} className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 px-2.5 py-2 text-[14px]">
          <span className="font-semibold tabular-nums">{dayLabel(f.key)}</span>
          <Meter ratio={f.minutes / goal} />
          <span className={cn("text-xs tabular-nums", f.reachedGoal ? "font-extrabold text-live dark:text-focus" : "text-muted")}>{durationText(f.minutes)}</span>
        </li>
      ))}
    </ul>
    {more}
    </div>
  );
}

function Notes({ metric, r, today }: { metric: ReviewMetric; r: Review; today: string }) {
  const notes: string[] = [];
  if (metric === "tasks" && r.unrecordedDone > 0 && (r.tasksRecordedSince === null || r.period.from < r.tasksRecordedSince)) {
    notes.push(`${r.unrecordedDone} việc đã xong từ trước chưa ghi ngày hoàn thành nên không được tính vào các ngày cũ${r.tasksRecordedSince ? `. Việc xong từ ${dayLabel(r.tasksRecordedSince)} trở đi có ngày.` : "."}`);
  }
  if ((metric === "learn" || metric === "focus") && r.period.from < addDays(today, -(KEEP_DAYS - 1))) notes.push("Ôn tập và tập trung chỉ được giữ 60 ngày gần nhất.");
  if (metric === "habits") notes.push("Một thói quen được tính từ ngày đầu tiên bạn ghi nhận nó.");
  if (!notes.length) return null;
  return (
    <div className="mt-3 flex flex-col gap-1 border-t border-card-line pt-3">
      {notes.map((n) => (
        <p key={n} className="m-0 text-[12.5px] leading-snug text-muted">
          {n}
        </p>
      ))}
    </div>
  );
}

/** Nhìn lại: what was done in a day, a week or a month: four numbers to pick from, the days as bars, the split as a ring and what is behind it. */
export function ReviewPage() {
  const data = useReviewData();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [metric, setMetric] = useState<ReviewMetric>("tasks");

  const range = parseRange(params.get("range"));
  const today = data?.input.today ?? "";
  const atParam = params.get("at");
  const at = atParam && YMD.test(atParam) && atParam <= today ? atParam : today;

  const review = useMemo(() => (data ? buildReview(data.input, periodOf(range, at, today), data.subjects) : null), [data, range, at, today]);
  const chartDays = useMemo(() => {
    if (!data || !review) return [];
    // A single day has nothing to draw by itself, so it is shown among the six days before it.
    return range === "day" ? Array.from({ length: 7 }, (_, i) => dayStat(data.input, addDays(at, i - 6))) : review.days;
  }, [data, review, range, at]);

  if (!data || !review) {
    return (
      <section aria-label="Nhìn lại" aria-busy="true" className="lr-panel">
        <p className="m-0 px-6 py-12 text-center text-[15px] text-muted">Đang tải…</p>
      </section>
    );
  }

  const go = (nextRange: ReviewRange, nextAt: string) => router.replace(`${pathname}?range=${nextRange}&at=${nextAt}`, { scroll: false });
  const { period } = review;
  const name = periodName(period, today);
  const against = range === "day" ? "ngày trước" : range === "week" ? "tuần trước" : "tháng trước";
  const tiles = tilesOf(review, against);
  const goal = data.input.focusGoal;

  const bars: Bar[] = chartDays.map((d) => {
    const { value, text } = barOf(metric, d);
    const label = range === "month" ? (["01", "05", "10", "15", "20", "25", "30"].includes(d.key.slice(8)) ? String(Number(d.key.slice(8))) : "") : WEEKDAY_SHORT[weekdayIndex(d.key)];
    return { key: d.key, label, value, text, future: d.future, selected: range === "day" && d.key === at };
  });
  const max = metric === "habits" ? 100 : Math.max(...bars.map((b) => b.value), metric === "focus" ? goal : 0);
  const summary = `${CHART_TITLE[metric]}: ${bars.filter((b) => !b.future).map((b) => `${b.label || dayLabel(b.key)} ${b.text}`).join(", ")}`;

  const donut = {
    tasks: { big: `${review.tasks.segments[0].value}/${review.tasks.segments[0].value + review.tasks.segments[1].value}`, small: "việc đã xong", empty: "Chưa có dữ liệu" },
    habits: { big: percent(review.totals.habitRate), small: "đã làm", empty: "Chưa có dữ liệu" },
    learn: { big: percent(review.totals.accuracy), small: "nhớ đúng", empty: "Chưa có dữ liệu" },
    focus: { big: durationText(review.totals.focus), small: "đã tập trung", empty: "Chưa có dữ liệu" },
  }[metric];
  const segments = { tasks: review.tasks, habits: review.habits, learn: review.learn, focus: review.focus }[metric].segments;
  const donutLabel = { tasks: "Việc theo trạng thái", habits: "Thói quen", learn: "Ôn tập", focus: "Các ngày tập trung" }[metric];

  return (
    <section aria-label="Nhìn lại" className="lr-panel flex flex-col gap-5 p-5 sm:p-6">
      {/* ---- the period ---- */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div role="group" aria-label="Khoảng thời gian" className="flex gap-1.5 rounded-full border border-card-line bg-card p-1">
          {RANGES.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === range}
              onClick={() => go(x.id, at)}
              className={cn("min-h-9 cursor-pointer rounded-full border-0 px-4 font-[inherit] text-sm font-bold", x.id === range ? "bg-selected text-selected-ink" : "bg-transparent text-muted hover:text-ink")}
            >
              {x.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button type="button" className="lr-ghost !px-2.5" aria-label={`${range === "day" ? "Ngày" : range === "week" ? "Tuần" : "Tháng"} trước`} onClick={() => go(range, shiftAnchor(range, at, -1))}>
            <Icon d={ICONS.chevronLeft} size={18} strokeWidth={2.2} />
          </button>
          <h2 className="m-0 min-w-[9.5rem] text-center text-[15px] font-extrabold tabular-nums" aria-live="polite">
            {periodLabel(period)}
            {range !== "day" && <span className="ml-1.5 font-semibold text-muted">{periodYear(period)}</span>}
          </h2>
          <button
            type="button"
            className="lr-ghost !px-2.5"
            aria-label={`${range === "day" ? "Ngày" : range === "week" ? "Tuần" : "Tháng"} sau`}
            disabled={period.current}
            onClick={() => go(range, shiftAnchor(range, at, 1))}
          >
            <Icon d={ICONS.chevronRight} size={18} strokeWidth={2.2} />
          </button>
          <button type="button" className="lr-ghost" disabled={period.current} onClick={() => go(range, today)}>
            Hiện tại
          </button>
        </div>
      </header>

      <p className="m-0 max-w-[62ch] text-[15.5px] leading-relaxed text-muted">{reviewSentence(review, name)}</p>

      {/* ---- four numbers, which are also the choice of what to look at ---- */}
      <div role="group" aria-label="Chọn số liệu" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={metric === t.id}
            onClick={() => setMetric(t.id)}
            className={cn(
              "flex min-w-0 cursor-pointer flex-col items-start gap-0.5 rounded-card border bg-card p-3.5 text-left font-[inherit] text-ink",
              metric === t.id ? "border-(--lr-accent) shadow-[inset_0_0_0_1px_var(--lr-accent)]" : "border-card-line hover:bg-hover",
            )}
          >
            <span className="text-[13px] font-bold text-muted">{t.label}</span>
            <span className="text-[26px] leading-tight font-extrabold tabular-nums">{t.value}</span>
            <span className="text-[12.5px] leading-snug text-muted">{t.sub}</span>
            <span className="mt-1 text-xs font-bold text-muted tabular-nums">{t.delta}</span>
          </button>
        ))}
      </div>

      {/* ---- the days, the split, and what is behind it ---- */}
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6 rounded-card border border-card-line bg-card p-4">
          <section aria-label="Theo ngày">
            <h3 className="m-0 mb-1 text-sm font-extrabold">{CHART_TITLE[metric]}</h3>
            {range === "day" && <p className="m-0 mb-1 text-xs text-muted">Ngày đang xem nằm giữa sáu ngày trước đó.</p>}
            <BarChart bars={bars} max={max} goal={metric === "focus" ? goal : undefined} summary={summary} />
          </section>
          <section aria-label={donutLabel}>
            <h3 className="m-0 mb-3 text-sm font-extrabold">{donutLabel}</h3>
            <Donut segments={segments} big={donut.big} small={donut.small} empty={donut.empty} label={donutLabel} />
          </section>
        </div>
        <section aria-label={LIST_TITLE[metric]} className="rounded-card border border-card-line bg-card p-4">
          <h3 className="m-0 mb-2 border-b border-card-line pb-2.5 text-sm font-extrabold">{LIST_TITLE[metric]}</h3>
          <Results key={`${metric}-${range}-${period.from}`} metric={metric} r={review} goal={goal} />
          <Notes metric={metric} r={review} today={today} />
        </section>
      </div>
    </section>
  );
}
