"use client";

import { Button } from "@/components/ui/button";

type SegmentedProps<T extends string | number> = {
  labelledBy: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (value: T) => void;
};

/** Group of pressable pills (aria-pressed) for single choice. */
export function Segmented<T extends string | number>({ labelledBy, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap justify-end gap-1.5">
      {options.map((o) => (
        <Button key={o.id} variant="segment" size="sm" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </Button>
      ))}
    </div>
  );
}
