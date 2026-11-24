"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type SwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  className?: string;
  "aria-labelledby"?: string;
  "aria-label"?: string;
  /** Optional label content rendered before the track (makes the whole row the switch). */
  children?: ReactNode;
};

/** A real <button role="switch" aria-checked> with the preview's 44×26 track. */
function Switch({ checked, onCheckedChange, className, children, ...aria }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      checked={checked}
      onCheckedChange={(v) => onCheckedChange(v)}
      nativeButton
      render={<button type="button" />}
      className={cn("group/switch flex min-h-11 items-center border-0 bg-transparent p-0 text-left text-ink", className)}
      {...aria}
    >
      {children}
      <span
        aria-hidden="true"
        className="block h-[26px] w-11 shrink-0 rounded-[13px] bg-switch-off p-[3px] transition-colors duration-200 group-data-checked/switch:bg-accent motion-reduce:transition-none"
      >
        <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-white transition-transform duration-200 data-checked:translate-x-[18px] motion-reduce:transition-none" />
      </span>
    </SwitchPrimitive.Root>
  );
}

export { Switch };
