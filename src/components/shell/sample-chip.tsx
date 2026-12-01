"use client";

import { useState } from "react";
import { Icon } from "@/components/icon";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ICONS } from "@/config/icons";
import { SAMPLE_COPY } from "@/config/sample";
import { useSampleData } from "@/hooks/use-sample-data";

/**
 * Top-bar chip for a person who still has the sample data they were given at first sign-in: it says so, and "Xóa" asks once before
 * deleting all of it in one go (what they made themselves stays). It is gone for good as soon as none of the sample data is in use.
 */
export function SampleChip() {
  const { has, clearing, clear } = useSampleData();
  const [open, setOpen] = useState(false);
  if (!has) return null;

  return (
    <div className="inline-flex items-center rounded-pill border border-card-line bg-card">
      <span className="pr-1 pl-3.5 text-sm font-semibold text-muted">{SAMPLE_COPY.chip}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          aria-label={SAMPLE_COPY.button}
          title={SAMPLE_COPY.button}
          className="mr-0.5 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-transparent px-3 text-sm font-bold text-ink hover:bg-hover"
        >
          <Icon d={ICONS.trash} size={15} strokeWidth={2} />
          Xóa
        </PopoverTrigger>
        <PopoverContent align="end" aria-label={SAMPLE_COPY.title} className="w-[min(320px,calc(100vw-24px))] gap-3 p-4">
          <h2 className="m-0 text-base font-extrabold">{SAMPLE_COPY.title}</h2>
          <p className="m-0 text-sm leading-snug text-muted">{SAMPLE_COPY.text}</p>
          <div className="flex gap-2">
            <Button
              variant="danger"
              className="flex-1"
              disabled={clearing}
              onClick={async () => {
                if (await clear()) setOpen(false);
              }}
            >
              {SAMPLE_COPY.confirm}
            </Button>
            <Button onClick={() => setOpen(false)}>{SAMPLE_COPY.keep}</Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
