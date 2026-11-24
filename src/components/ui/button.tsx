import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Nexus buttons (pill shapes from the approved preview). Also usable on <Link> via buttonVariants(). */
const buttonVariants = cva(
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-pill text-sm disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        /** Accent fill: "+ Thêm việc", "Bắt đầu" */
        primary: "border-0 bg-accent px-[18px] font-bold text-accent-ink hover:brightness-110",
        /** Card pill: "Dừng", "Xuất JSON" */
        secondary: "border border-card-line bg-card px-4 font-semibold text-ink hover:bg-hover",
        /** Ink fill: "Về Kế hoạch" */
        ink: "border-0 bg-ink px-5 font-bold text-ink-inv hover:opacity-90",
        danger: "border border-danger-line bg-card px-4 font-semibold text-danger hover:bg-hover",
        /** 44px round icon button */
        icon: "size-11 border border-card-line bg-card p-0 text-ink hover:bg-hover",
        /** Pressable segment (aria-pressed): theme, remind-before, sounds */
        segment:
          "border border-card-line bg-card px-3.5 font-semibold text-ink hover:bg-hover aria-pressed:border-selected aria-pressed:bg-selected aria-pressed:text-selected-ink",
      },
      size: {
        default: "",
        sm: "min-h-10",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  },
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}

export { Button, buttonVariants };
