import * as React from "react";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";

/*
 * Skeleton and ShimmerText: calm placeholders while content or an AI reply is
 * loading. Both read semantic M3 tokens and fall back to static styling under
 * `prefers-reduced-motion` or `motion="none"`.
 */

const variants = {
  rect: "rounded-shape-medium",
  text: "h-4 rounded-shape-extra-small",
  circle: "rounded-shape-full",
} as const;

export type SkeletonVariant = keyof typeof variants;

export interface SkeletonProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Visual silhouette: rectangular block, text line or circle. */
  variant?: SkeletonVariant;
  /** For `variant="text"`, render several stacked lines with a shorter final line. */
  lines?: number;
  motion?: MotionProp;
}

const skeletonShimmer = [
  "bg-surface-container-highest",
  "motion-safe:[background-image:linear-gradient(110deg,var(--ex-color-surface-container-highest)_40%,var(--ex-color-surface-container-low)_50%,var(--ex-color-surface-container-highest)_60%)]",
  "motion-safe:bg-[length:300%_100%]",
  "motion-safe:[animation:ex-shimmer_1.8s_var(--ex-easing-standard)_infinite]",
  "motion-reduce:animate-none data-[motion=none]:bg-none data-[motion=none]:animate-none",
];

export function Skeleton({ className, variant = "rect", lines, motion, "aria-label": ariaLabel, ...props }: SkeletonProps) {
  const decorative = !ariaLabel;

  if (variant === "text" && lines && lines > 1) {
    return (
      <div
        data-slot="skeleton"
        data-variant="text"
        data-motion={motion}
        aria-hidden={decorative || undefined}
        aria-label={ariaLabel}
        role={ariaLabel ? "status" : undefined}
        className={cn("flex w-full flex-col gap-2", className)}
        {...props}
      >
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            data-motion={motion}
            className={cn("block", variants.text, skeletonShimmer, index === lines - 1 ? "w-3/4" : "w-full")}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      data-slot="skeleton"
      data-variant={variant}
      data-motion={motion}
      aria-hidden={decorative || undefined}
      aria-label={ariaLabel}
      role={ariaLabel ? "status" : undefined}
      className={cn("block", variants[variant], skeletonShimmer, className)}
      {...props}
    />
  );
}

const shimmerStaticTones = {
  tertiary: "text-tertiary",
  primary: "text-primary",
  neutral: "text-on-surface-variant",
} as const;

const shimmerTones = {
  tertiary: [
    "text-tertiary",
    "motion-safe:[background-image:linear-gradient(110deg,var(--ex-color-on-surface-variant)_40%,var(--ex-color-tertiary)_50%,var(--ex-color-on-surface-variant)_60%)]",
  ],
  primary: [
    "text-primary",
    "motion-safe:[background-image:linear-gradient(110deg,var(--ex-color-on-surface-variant)_40%,var(--ex-color-primary)_50%,var(--ex-color-on-surface-variant)_60%)]",
  ],
  neutral: [
    "text-on-surface-variant",
    "motion-safe:[background-image:linear-gradient(110deg,var(--ex-color-on-surface-variant)_40%,var(--ex-color-on-surface)_50%,var(--ex-color-on-surface-variant)_60%)]",
  ],
} as const;

export type ShimmerTone = keyof typeof shimmerTones;

export interface ShimmerTextProps extends React.HTMLAttributes<HTMLElement> {
  /** Element tag to render. */
  as?: "span" | "p" | "div";
  /** Color role for the sweeping highlight. Defaults to `tertiary` for active AI states. */
  tone?: ShimmerTone;
  /** Toggle the shimmer off once work finishes, leaving plain text. */
  active?: boolean;
  motion?: MotionProp;
}

export function ShimmerText({
  as = "span",
  tone = "tertiary",
  active = true,
  motion,
  className,
  children,
  ...props
}: ShimmerTextProps) {
  const animated = active && motion !== "none";
  return React.createElement(
    as,
    {
      "data-slot": "shimmer-text",
      "data-tone": tone,
      "data-active": active ? "" : undefined,
      "data-motion": motion,
      className: cn(
        "inline-block",
        active && !animated && shimmerStaticTones[tone],
        animated && [
          shimmerTones[tone],
          "motion-safe:bg-[length:300%_100%] motion-safe:bg-clip-text motion-safe:text-transparent",
          "motion-safe:[animation:ex-shimmer_2s_var(--ex-easing-standard)_infinite]",
          "motion-reduce:bg-none motion-reduce:animate-none",
        ],
        className,
      ),
      ...props,
    },
    children,
  );
}
