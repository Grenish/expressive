"use client";

import * as React from "react";
import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";
import { type VariantProps, cva } from "class-variance-authority";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useFluidPress } from "@/registry/lib/use-fluid";
import { Ripple } from "@/registry/components/ripple";

/*
 * Cards group content and actions about a single subject.
 *
 * Surface variants cover M3's elevated, filled and outlined cards plus M3
 * Expressive tonal containers (tonal, primary, tertiary). Corner radii are
 * driven by `--ex-card-radius` so inset media stays concentric with the card
 * and interactive press morphs work cleanly for every resting shape.
 *
 * Make the whole card actionable with `interactive` and `render` (e.g.
 * `render={<a href="/post" />}` or `render={<button type="button" />}`).
 */

export const cardVariants = cva(
  [
    "group/card relative flex overflow-hidden [border-radius:var(--ex-card-radius)]",
    "transition-[box-shadow,border-radius,border-color,background-color] spring-spatial-fast",
  ],
  {
    variants: {
      variant: {
        elevated:
          "bg-surface-container-low text-on-surface shadow-elevation-1 ring-1 ring-outline-variant/25 [--ex-card-muted:var(--ex-color-on-surface-variant)]",
        filled:
          "bg-surface-container-highest text-on-surface [--ex-card-muted:var(--ex-color-on-surface-variant)]",
        outlined:
          "border border-outline-variant bg-surface text-on-surface [--ex-card-muted:var(--ex-color-on-surface-variant)]",
        tonal:
          "bg-secondary-container text-on-secondary-container [--ex-card-muted:color-mix(in_srgb,currentColor_78%,transparent)]",
        primary:
          "bg-primary-container text-on-primary-container [--ex-card-muted:color-mix(in_srgb,currentColor_78%,transparent)]",
        tertiary:
          "bg-tertiary-container text-on-tertiary-container [--ex-card-muted:color-mix(in_srgb,currentColor_78%,transparent)]",
      },
      shape: {
        small: "[--ex-card-radius:var(--ex-shape-corner-small)] [--ex-card-radius-pressed:var(--ex-shape-corner-large)]",
        medium: "[--ex-card-radius:var(--ex-shape-corner-medium)] [--ex-card-radius-pressed:var(--ex-shape-corner-extra-large)]",
        large: "[--ex-card-radius:var(--ex-shape-corner-large)] [--ex-card-radius-pressed:var(--ex-shape-corner-extra-large)]",
        "extra-large": "[--ex-card-radius:var(--ex-shape-corner-extra-large)] [--ex-card-radius-pressed:var(--ex-shape-corner-medium)]",
        squircle:
          "[--ex-card-radius:var(--ex-shape-corner-extra-large)] [--ex-card-radius-pressed:var(--ex-shape-corner-medium)] corner-squircle",
        cut: "[--ex-card-radius:var(--ex-shape-corner-large)] [--ex-card-radius-pressed:var(--ex-shape-corner-extra-small)] corner-cut",
      },
      orientation: {
        vertical: "flex-col",
        horizontal: "flex-col sm:flex-row",
      },
      interactive: {
        true: "state-layer focus-ring cursor-pointer text-start active:[border-radius:var(--ex-card-radius-pressed)]",
        false: "",
      },
      selected: {
        true: "ring-2 ring-primary",
        false: "",
      },
    },
    compoundVariants: [
      { interactive: true, variant: "elevated", className: "hover:shadow-elevation-2" },
      { interactive: true, variant: "filled", className: "hover:shadow-elevation-1" },
      { interactive: true, variant: "outlined", className: "hover:border-outline" },
      { interactive: true, variant: "tonal", className: "hover:shadow-elevation-1" },
      { interactive: true, variant: "primary", className: "hover:shadow-elevation-1" },
      { interactive: true, variant: "tertiary", className: "hover:shadow-elevation-1" },
      {
        selected: true,
        variant: "elevated",
        className:
          "bg-secondary-container text-on-secondary-container [--ex-card-muted:color-mix(in_srgb,currentColor_78%,transparent)]",
      },
      {
        selected: true,
        variant: "filled",
        className:
          "bg-secondary-container text-on-secondary-container [--ex-card-muted:color-mix(in_srgb,currentColor_78%,transparent)]",
      },
      {
        selected: true,
        variant: "outlined",
        className:
          "border-primary bg-[color-mix(in_srgb,var(--ex-color-primary-container)_24%,var(--ex-color-surface))] ring-1",
      },
    ],
    defaultVariants: {
      variant: "elevated",
      shape: "medium",
      orientation: "vertical",
      interactive: false,
      selected: false,
    },
  },
);

export type CardVariant = NonNullable<VariantProps<typeof cardVariants>["variant"]>;
export type CardShape = NonNullable<VariantProps<typeof cardVariants>["shape"]>;

export interface CardProps extends Omit<useRender.ComponentProps<"div">, "className">, VariantProps<typeof cardVariants> {
  /** Disables interaction on an interactive card. */
  disabled?: boolean;
  motion?: MotionProp;
  className?: string;
}

/**
 * A surface for related content. Make the whole card actionable with
 * `interactive` and a `render` element, e.g. `render={<a href="/post" />}`.
 */
export function Card({
  className,
  variant = "elevated",
  shape = "medium",
  orientation = "vertical",
  interactive = false,
  selected = false,
  disabled = false,
  motion,
  render,
  ref,
  children,
  ...props
}: CardProps) {
  const local = React.useRef<HTMLDivElement>(null);
  useFluidPress(local, motion, Boolean(interactive && !disabled));

  return useRender({
    defaultTagName: "div",
    render,
    ref: [local, ref].filter(Boolean) as React.Ref<HTMLDivElement>[],
    props: mergeProps<"div">(
      {
        "data-slot": "card",
        "data-variant": variant,
        "data-shape": shape,
        "data-orientation": orientation,
        "data-interactive": interactive ? "" : undefined,
        "data-selected": selected ? "" : undefined,
        "data-disabled": disabled ? "" : undefined,
        "data-motion": motion,
        "aria-disabled": interactive && disabled ? true : undefined,
        className: cn(
          cardVariants({ variant, shape, orientation, interactive: Boolean(interactive && !disabled), selected }),
          disabled && "pointer-events-none opacity-(--ex-disabled-content)",
          className,
        ),
        children: (
          <>
            {children}
            {interactive && <Ripple motion={motion} disabled={disabled} />}
          </>
        ),
      } as React.ComponentProps<"div">,
      props,
    ),
  });
}

const mediaAspects = {
  auto: "",
  video: "aspect-video",
  wide: "aspect-[21/9]",
  square: "aspect-square",
  portrait: "aspect-[4/5]",
} as const;

export interface CardMediaProps extends React.ComponentProps<"div"> {
  /** Nest the media inside the card with concentric corners instead of running edge-to-edge. */
  inset?: boolean;
  /** Lock a stable aspect ratio to prevent layout shift while media loads. */
  aspect?: keyof typeof mediaAspects;
  /** Optional badge, chip or scrim caption layered over the media frame. */
  overlay?: React.ReactNode;
}

export function CardMedia({ className, inset = false, aspect = "auto", overlay, children, ...props }: CardMediaProps) {
  return (
    <div
      data-slot="card-media"
      data-inset={inset ? "" : undefined}
      className={cn(
        "relative shrink-0 overflow-hidden",
        mediaAspects[aspect],
        inset &&
          "m-2.5 mb-0 [border-radius:max(var(--ex-shape-corner-small),calc(var(--ex-card-radius)-0.625rem))] group-data-[orientation=horizontal]/card:sm:mb-2.5 group-data-[orientation=horizontal]/card:sm:me-0",
        !inset && "not-first-of-type:mt-3 group-data-[orientation=horizontal]/card:sm:mt-0",
        "[&>img]:size-full [&>img]:object-cover [&>img]:transition-transform [&>img]:spring-spatial-default",
        "group-data-interactive/card:group-hover/card:[&>img]:scale-[1.03]",
        className,
      )}
      {...props}
    >
      {children}
      {overlay}
    </div>
  );
}

/** Column wrapper for text and actions beside `<CardMedia>` in a horizontal card. */
export function CardBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-body" className={cn("flex min-w-0 flex-1 flex-col", className)} {...props} />;
}

export interface CardHeaderProps extends React.ComponentProps<"div"> {
  /** Leading avatar, icon or Material shape badge. */
  leading?: React.ReactNode;
  /** Trailing action (an IconButton, toggle or status badge). */
  action?: React.ReactNode;
}

export function CardHeader({ className, leading, action, children, ...props }: CardHeaderProps) {
  const hasSlots = leading !== undefined || action !== undefined;
  return (
    <div
      data-slot="card-header"
      className={cn(
        "px-5 pt-5 pb-1 last-of-type:pb-5",
        hasSlots ? "flex items-start gap-3.5" : "flex flex-col gap-1",
        className,
      )}
      {...props}
    >
      {hasSlots ? (
        <>
          {leading && <div className="flex shrink-0 items-center pt-0.5">{leading}</div>}
          <div className="flex min-w-0 flex-1 flex-col gap-1">{children}</div>
          {action && <div className="-me-1.5 -mt-1 flex shrink-0 items-center">{action}</div>}
        </>
      ) : (
        children
      )}
    </div>
  );
}

export function CardEyebrow({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="card-eyebrow"
      className={cn("text-label-medium uppercase tracking-[0.06em] text-(--ex-card-muted)", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: React.ComponentProps<"h3">) {
  return (
    <h3
      data-slot="card-title"
      className={cn("text-title-large-emphasized tracking-[-0.01em] text-balance text-current", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-body-medium text-pretty text-(--ex-card-muted)", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-5 pt-3 pb-4 text-body-medium text-current first-of-type:pt-5 last-of-type:pb-5", className)}
      {...props}
    />
  );
}

export function CardActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-actions"
      className={cn("mt-auto flex flex-wrap items-center justify-end gap-2 px-5 pt-3 pb-5 first-of-type:pt-5", className)}
      {...props}
    />
  );
}
