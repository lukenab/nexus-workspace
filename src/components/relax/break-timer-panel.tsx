"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { RelaxPanel } from "@/components/relax/relax-panel";
import { Button } from "@/components/ui/button";
import { BREAK_MAX, BREAK_MIN, BREAK_PRESETS, MESSAGES } from "@/config/options";
import { useCountdown } from "@/hooks/use-countdown";
import { formatCountdown } from "@/lib/format-date";
import { useBreakTimer } from "@/stores/break-timer-store";
import { useUi } from "@/stores/ui-store";

export function BreakTimerPanel() {
  const { endAt, duration, done, customMin, start, stop, finish, reset, setCustomMin } = useBreakTimer();
  const notify = useUi((s) => s.notify);
  const router = useRouter();
  const remaining = useCountdown(endAt, duration, finish);
  const [invalid, setInvalid] = useState(false);

  const startCustom = () => {
    const minutes = Math.round(Number(customMin));
    if (!(minutes >= BREAK_MIN && minutes <= BREAK_MAX)) {
      setInvalid(true);
      notify(MESSAGES.breakRange);
      return;
    }
    setInvalid(false);
    start(minutes);
  };

  return (
    <RelaxPanel aria-labelledby="nx-h-tm">
      <h2 id="nx-h-tm" className="m-0 text-lg font-extrabold">
        Hẹn giờ nghỉ
      </h2>

      {endAt === null && !done && (
        <>
          <div role="group" aria-label="Chọn thời gian nghỉ" className="flex flex-wrap gap-2">
            {BREAK_PRESETS.map((m) => (
              <Button key={m} onClick={() => start(m)}>
                {m} phút
              </Button>
            ))}
          </div>
          <form
            noValidate
            className="flex flex-wrap items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              startCustom();
            }}
          >
            <label htmlFor="nx-tm-min" className="text-sm font-bold">
              Tùy chỉnh
            </label>
            <input
              id="nx-tm-min"
              type="number"
              inputMode="numeric"
              min={BREAK_MIN}
              max={BREAK_MAX}
              step={1}
              value={customMin}
              aria-invalid={invalid || undefined}
              aria-describedby="nx-tm-unit"
              onChange={(e) => {
                setCustomMin(e.target.value);
                setInvalid(false);
              }}
              className="min-h-11 w-[84px] rounded-xl border border-card-line bg-card px-3 text-[15px] text-ink tabular-nums aria-invalid:border-danger"
            />
            <span id="nx-tm-unit" className="text-sm text-muted">
              phút
            </span>
            <Button type="submit" variant="primary">
              Bắt đầu
            </Button>
          </form>
        </>
      )}

      {endAt !== null && (
        <div className="flex items-center justify-between gap-3">
          <span role="timer" aria-live="off" className="text-[40px] font-light tracking-[-0.03em] tabular-nums">
            {formatCountdown(remaining)}
          </span>
          <Button onClick={stop}>Dừng</Button>
        </div>
      )}

      {done && (
        <>
          <p role="status" className="m-0 text-[15px] font-semibold">
            Hết giờ nghỉ. Quay lại làm việc nhé.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              onClick={() => {
                reset();
                router.push("/today");
              }}
            >
              Về Hôm nay
            </Button>
            <Button onClick={reset}>Nghỉ thêm</Button>
          </div>
        </>
      )}
    </RelaxPanel>
  );
}
