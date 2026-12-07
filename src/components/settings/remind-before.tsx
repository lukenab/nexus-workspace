"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SpanForm } from "@/components/ui/span-form";
import { ICONS } from "@/config/icons";
import { REMIND_QUICK, REMIND_SPAN_COPY } from "@/config/options";
import { spanText } from "@/lib/remind-span";
import { cn } from "@/lib/utils";

/**
 * "Nhắc trước" in one line: Đúng giờ, 15 phút, 30 phút and "Tùy chỉnh", which opens a small box for any whole number of minutes, hours or days up to a week. When the value is
 * not one of the three it is the "Tùy chỉnh" button that is pressed and it says the value ("2 giờ"), so the line never grows.
 */
export function RemindBefore({ labelledBy, value, onChange }: { labelledBy: string; value: number; onChange: (minutes: number) => void }) {
  const [open, setOpen] = useState(false);
  const custom = !REMIND_QUICK.includes(value);

  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap justify-end gap-1.5">
      {REMIND_QUICK.map((m) => (
        <Button key={m} variant="segment" size="sm" aria-pressed={m === value} onClick={() => onChange(m)}>
          {spanText(m)}
        </Button>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          aria-pressed={custom}
          aria-label={custom ? `${REMIND_SPAN_COPY.custom}: ${spanText(value)}` : REMIND_SPAN_COPY.custom}
          className={cn(buttonVariants({ variant: "segment", size: "sm" }), "cursor-pointer gap-1.5 pr-3")}
        >
          {custom ? spanText(value) : REMIND_SPAN_COPY.custom}
          <Icon d={ICONS.chevron} size={14} strokeWidth={2.2} aria-hidden="true" />
        </PopoverTrigger>
        <PopoverContent align="end" className="p-3">
          <SpanForm
            minutes={value}
            onApply={(m) => {
              onChange(m);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}
