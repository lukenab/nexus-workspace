"use client";

import { useId } from "react";
import { useNowMinute } from "@/hooks/use-now";
import { DATE_FORMATS, type DateFormat } from "@/lib/format-date";

/**
 * Text that shows the visitor's current date/time.
 * Hard loads: an inline script fills it in before paint (the server can't know the clock).
 * Client renders: computed directly and refreshed every minute.
 */
export function LiveDate({ format, className }: { format: DateFormat; className?: string }) {
  const id = useId();
  const now = useNowMinute();
  const fn = DATE_FORMATS[format];
  return (
    <>
      <time id={id} className={className} suppressHydrationWarning>
        {now ? fn(now) : ""}
      </time>
      <script
        // Executes only on the server-rendered document; inert on client renders.
        type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: `(function(){var n=document.getElementById(${JSON.stringify(id)});if(n)n.textContent=(${fn.toString()})(new Date())})()`,
        }}
      />
    </>
  );
}
