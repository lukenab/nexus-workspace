"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { cn } from "@/lib/utils";

type SliderProps = {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  /** Accessible name: one of these is required. */
  "aria-label"?: string;
  "aria-labelledby"?: string;
  /** Spoken value, e.g. the motion level name. */
  getAriaValueText?: (value: number) => string;
};

/** Single-value range slider (Base UI) styled like the preview's accent range input. */
function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  disabled,
  className,
  getAriaValueText,
  ...aria
}: SliderProps) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      value={value}
      onValueChange={(v) => onValueChange(Array.isArray(v) ? v[0] : v)}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      thumbAlignment="edge"
      className={cn("w-full data-disabled:opacity-40", className)}
    >
      <SliderPrimitive.Control className="relative flex h-7 w-full touch-none items-center select-none data-disabled:cursor-not-allowed">
        <SliderPrimitive.Track className="relative h-1.5 w-full rounded-full bg-track">
          <SliderPrimitive.Indicator className="rounded-full bg-accent" />
          <SliderPrimitive.Thumb
            {...aria}
            getAriaValueText={getAriaValueText ? (_f, v) => getAriaValueText(v) : undefined}
            className={cn(
              "block size-[18px] rounded-full border-2 border-white bg-accent shadow-[0_1px_3px_rgba(0,0,0,.3)] outline-none",
              "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-focus",
              "after:absolute after:-inset-3 after:content-['']",
            )}
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
