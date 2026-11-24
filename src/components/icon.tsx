import type { SVGProps } from "react";

type IconProps = Omit<SVGProps<SVGSVGElement>, "d"> & {
  /** 24×24 stroke path. */
  d: string;
  size?: number;
  strokeWidth?: number;
};

/** Stroke icon on a 24×24 grid (stroke 1.9 by default). Decorative unless labelled. */
export function Icon({ d, size = 20, strokeWidth = 1.9, ...props }: IconProps) {
  const labelled = props["aria-label"] != null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={labelled ? undefined : true}
      role={labelled ? "img" : undefined}
      focusable="false"
      {...props}
    >
      <path d={d} />
    </svg>
  );
}
