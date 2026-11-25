"use client";

import Link from "next/link";
import { TODAY_PANEL_MAX } from "@/config/habits";
import { useHabitsView } from "@/hooks/use-habits-view";
import { mondayOf, weekStats } from "@/lib/habits";

/**
 * "Thói quen tuần này" on Hôm nay: done / scheduled days of this week for up to four habits, read from the
 * same store as the Thói quen page (so the numbers always match). Habits with no scheduled day this week are left out.
 */
export function HabitsPanel() {
  const { habits, todayKey } = useHabitsView();
  const rows = todayKey
    ? habits
        .map((h) => ({ habit: h, ...weekStats(h, mondayOf(todayKey), todayKey) }))
        .filter((r) => r.total > 0)
        .slice(0, TODAY_PANEL_MAX)
    : [];

  return (
    <section aria-labelledby="nx-h-hb" className="glass px-[22px] pt-[18px] pb-[22px]">
      <h2 id="nx-h-hb" className="m-0 mb-3 text-xl font-extrabold">
        Thói quen tuần này
      </h2>
      {todayKey && rows.length === 0 ? (
        <p className="m-0 text-sm text-muted">
          Chưa có thói quen nào cho tuần này.{" "}
          <Link href="/habit" className="font-semibold text-accent underline underline-offset-2">
            Mở trang Thói quen
          </Link>
        </p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
          {rows.map(({ habit, done, total }) => {
            const name = habit.name || "Chưa đặt tên";
            return (
              <div key={habit.id} className="rounded-card border border-card-line bg-card px-4 py-3.5">
                <div className="truncate text-sm font-bold">{name}</div>
                <div className="mt-0.5 mb-2.5 text-[13px] text-muted">
                  {done}/{total} ngày
                </div>
                <div
                  role="progressbar"
                  aria-label={name}
                  aria-valuemin={0}
                  aria-valuemax={total}
                  aria-valuenow={done}
                  aria-valuetext={`${done}/${total} ngày`}
                  className="h-2 overflow-hidden rounded-sm bg-track"
                >
                  {/* width is data, not UI state */}
                  <div className="h-full rounded-sm bg-accent" style={{ width: `${Math.round((done / total) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
