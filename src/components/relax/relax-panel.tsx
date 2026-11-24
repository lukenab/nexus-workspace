import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Glass panel used by the Relax column. */
export function RelaxPanel({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn("glass flex flex-col gap-3 px-[22px] py-[18px]", className)} {...props} />;
}
