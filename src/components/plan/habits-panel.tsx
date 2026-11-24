import { SAMPLE_HABITS } from "@/data/sample";

export function HabitsPanel() {
  return (
    <section aria-labelledby="nx-h-hb" className="glass px-[22px] pt-[18px] pb-[22px]">
      <h2 id="nx-h-hb" className="m-0 mb-3 text-xl font-extrabold">
        Thói quen tuần này
      </h2>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
        {SAMPLE_HABITS.map((h) => (
          <div key={h.name} className="rounded-card border border-card-line bg-card px-4 py-3.5">
            <div className="text-sm font-bold">{h.name}</div>
            <div className="mt-0.5 mb-2.5 text-[13px] text-muted">
              {h.now}/{h.max} ngày
            </div>
            <div
              role="progressbar"
              aria-label={h.name}
              aria-valuemin={0}
              aria-valuemax={h.max}
              aria-valuenow={h.now}
              aria-valuetext={`${h.now}/${h.max} ngày`}
              className="h-2 overflow-hidden rounded-sm bg-track"
            >
              {/* width is data, not UI state */}
              <div className="h-full rounded-sm bg-accent" style={{ width: `${Math.round((h.now / h.max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
