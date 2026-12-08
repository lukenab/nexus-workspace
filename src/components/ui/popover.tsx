"use client";

import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@/lib/utils";

/**
 * Base UI popover styled for Nexus: opens below its trigger, Esc and outside click close it,
 * focus moves into it on open and back to the trigger on close.
 */
function Popover(props: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root {...props} />;
}

function PopoverTrigger(props: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverContent({
  align = "start",
  side = "bottom",
  sideOffset = 6,
  arrow = false,
  className,
  children,
  ...props
}: PopoverPrimitive.Popup.Props & Pick<PopoverPrimitive.Positioner.Props, "align" | "side" | "sideOffset"> & { /** A small arrow from the popup to its trigger. */ arrow?: boolean }) {
  return (
    <PopoverPrimitive.Portal>
      {/* Above the task dialog (z-40) so the same popover works inside it. */}
      <PopoverPrimitive.Positioner className="z-50 outline-none" align={align} side={side} sideOffset={sideOffset} collisionPadding={8}>
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "flex origin-(--transform-origin) flex-col rounded-card border border-card-line bg-menu p-2 text-ink shadow-[0_14px_36px_rgba(0,0,0,.2)] outline-none",
            "duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none",
            className,
          )}
          {...props}
        >
          {arrow && (
            <PopoverPrimitive.Arrow
              aria-hidden="true"
              className="block size-3 rotate-45 border-card-line bg-menu data-[side=bottom]:-top-1.5 data-[side=bottom]:border-t data-[side=bottom]:border-l data-[side=top]:-bottom-1.5 data-[side=top]:border-r data-[side=top]:border-b"
            />
          )}
          {children}
        </PopoverPrimitive.Popup>
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverTrigger, PopoverContent };
