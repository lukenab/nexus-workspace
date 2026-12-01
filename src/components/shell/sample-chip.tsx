"use client";

import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SAMPLE_COPY } from "@/config/sample";
import { cn } from "@/lib/utils";
import { useSampleData } from "@/hooks/use-sample-data";

/**
 * Top-bar button "Xóa dữ liệu mẫu" (the danger look: red outline and text, no icon) for a person who still has the sample data they were given at first sign-in: it asks once before
 * deleting all of it in one go (what they made themselves stays). It is gone for good as soon as none of the sample data is in use.
 */
export function SampleChip() {
  const { has, clearing, clear } = useSampleData();
  const [open, setOpen] = useState(false);
  if (!has) return null;

  return (
    <div className="inline-flex items-center">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger className={cn(buttonVariants({ variant: "danger", size: "sm" }), "cursor-pointer border-danger bg-transparent px-4 font-bold hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]")}>
          {SAMPLE_COPY.button}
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
