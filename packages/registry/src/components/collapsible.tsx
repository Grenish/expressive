"use client";

import * as React from "react";
import { Collapsible as BaseCollapsible } from "@base-ui/react/collapsible";
import { cn } from "@/registry/lib/utils";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useComposedRef, useFluidPress } from "@/registry/lib/use-fluid";

/*
 * Collapsible: a single expandable disclosure built on Base UI.
 *
 * Variants:
 *   plain     unstyled primitive (default) — composes into custom headers,
 *             toolbars and AI traces (Reasoning, ToolCall, Sources, Plan)
 *   filled    M3 Expressive tonal surface tile whose corners bloom on open
 *   outlined  crisp bordered disclosure with a hairline panel divider
 *   tonal     secondary-container callout tile that deepens and blooms on open
 *   pill      capsule bar that morphs from a full pill into an elevated card
 *   ghost     compact inline trigger with a left-guided reveal rail below
 *
 *   <Collapsible variant="filled" defaultOpen>
 *     <CollapsibleTrigger icon={<SettingsIcon />} meta="3 params">
 *       Model parameters
 *     </CollapsibleTrigger>
 *     <CollapsiblePanel>…</CollapsiblePanel>
 *   </Collapsible>
 */

export type CollapsibleVariant = "plain" | "filled" | "outlined" | "tonal" | "pill" | "ghost";
export type CollapsibleIndicator = "chevron" | "plus" | "none";

interface CollapsibleContextValue {
  variant: CollapsibleVariant;
  motion?: MotionProp;
}

const CollapsibleContext = React.createContext<CollapsibleContextValue>({ variant: "plain" });

const rootVariants: Record<CollapsibleVariant, string> = {
  plain: "",
  filled: [
    "overflow-hidden bg-surface-container text-on-surface",
    "[--ex-collapsible-radius:var(--ex-shape-corner-large)] data-open:[--ex-collapsible-radius:var(--ex-shape-corner-extra-large)]",
    "[border-radius:var(--ex-collapsible-radius)] transition-[border-radius,background-color] spring-spatial-fast",
  ].join(" "),
  outlined: [
    "overflow-hidden rounded-shape-large border border-outline-variant bg-surface text-on-surface",
    "transition-[border-color,background-color] spring-effects-fast data-open:border-outline",
  ].join(" "),
  tonal: [
    "overflow-hidden bg-[color-mix(in_srgb,var(--ex-color-secondary-container)_68%,var(--ex-color-surface))] text-on-secondary-container",
    "[--ex-collapsible-radius:var(--ex-shape-corner-large)] data-open:[--ex-collapsible-radius:var(--ex-shape-corner-extra-large)]",
    "[border-radius:var(--ex-collapsible-radius)] transition-[border-radius,background-color] spring-spatial-fast data-open:bg-secondary-container",
  ].join(" "),
  pill: [
    "overflow-hidden bg-surface-container-high text-on-surface",
    "[--ex-control-height:3rem] [--ex-collapsible-radius:calc(var(--ex-control-height)/2)]",
    "data-open:[--ex-collapsible-radius:var(--ex-shape-corner-large-increased)]",
    "[border-radius:var(--ex-collapsible-radius)]",
    "data-open:bg-surface-container-low data-open:shadow-elevation-1 data-open:ring-1 data-open:ring-outline-variant/30",
    "transition-[border-radius,background-color,box-shadow] spring-spatial-fast",
  ].join(" "),
  ghost: "items-start text-on-surface",
};

const triggerVariants: Record<CollapsibleVariant, string> = {
  plain: "",
  filled: "state-layer flex min-h-13 w-full items-center gap-3 px-4 py-3 text-start [--ex-focus-ring-offset:-2px]",
  outlined: "state-layer flex min-h-13 w-full items-center gap-3 px-4 py-3 text-start [--ex-focus-ring-offset:-2px]",
  tonal: "state-layer flex min-h-13 w-full items-center gap-3 px-4 py-3 text-start [--ex-focus-ring-offset:-2px]",
  pill: "state-layer flex min-h-12 w-full items-center gap-3 px-5 py-2.5 text-start [--ex-focus-ring-offset:-2px]",
  ghost:
    "state-layer inline-flex h-9 w-fit items-center gap-2 rounded-shape-full px-3 text-start text-label-large text-on-surface-variant transition-colors spring-effects-fast hover:text-on-surface data-panel-open:text-on-surface",
};

const contentVariants: Record<Exclude<CollapsibleVariant, "plain">, string> = {
  filled: "border-t border-outline-variant/45 px-4 py-3.5 text-body-medium text-on-surface-variant",
  outlined: "border-t border-outline-variant/60 px-4 py-3.5 text-body-medium text-on-surface-variant",
  tonal: "border-t border-on-secondary-container/15 px-4 py-3.5 text-body-medium text-on-secondary-container/85",
  pill: "border-t border-outline-variant/40 px-5 py-4 text-body-medium text-on-surface-variant",
  ghost: "mt-1.5 ms-3.5 border-s-2 border-outline-variant/75 ps-4 py-1 text-body-medium text-on-surface-variant",
};

function defaultIndicator(variant: CollapsibleVariant): CollapsibleIndicator {
  if (variant === "plain") return "none";
  if (variant === "pill") return "plus";
  return "chevron";
}

function Indicator({ kind, variant }: { kind: Exclude<CollapsibleIndicator, "none">; variant: CollapsibleVariant }) {
  if (kind === "plus") {
    return (
      <span
        aria-hidden="true"
        data-slot="collapsible-indicator"
        className={cn(
          "relative flex size-7 shrink-0 items-center justify-center rounded-shape-full transition-[background-color,color] spring-effects-fast",
          variant === "tonal"
            ? "bg-surface/40 text-current group-data-panel-open:bg-secondary group-data-panel-open:text-on-secondary"
            : "bg-surface-container-highest text-on-surface-variant group-data-panel-open:bg-primary group-data-panel-open:text-on-primary",
        )}
      >
        {/* Horizontal bar stays steady; vertical bar rotates flat to morph `+` into `−`. */}
        <span className="absolute h-0.5 w-3 rounded-shape-full bg-current" />
        <span className="absolute h-3 w-0.5 rounded-shape-full bg-current transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast group-data-panel-open:rotate-90 group-data-panel-open:opacity-0" />
      </span>
    );
  }

  if (variant === "ghost") {
    return (
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        data-slot="collapsible-indicator"
        fill="currentColor"
        className="size-4.5 shrink-0 text-on-surface-variant transition-transform spring-spatial-fast group-data-panel-open:rotate-90 group-data-panel-open:text-primary"
      >
        <path d="M9.4 18 8 16.6l4.6-4.6L8 7.4 9.4 6l6 6Z" />
      </svg>
    );
  }

  return (
    <span
      aria-hidden="true"
      data-slot="collapsible-indicator"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-shape-full transition-[transform,translate,scale,rotate,background-color,color] spring-spatial-fast group-data-panel-open:rotate-180",
        variant === "tonal"
          ? "bg-surface/40 text-current"
          : "text-on-surface-variant group-data-panel-open:bg-secondary-container group-data-panel-open:text-on-secondary-container",
      )}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" className="size-5">
        <path d="m12 15.4-6-6L7.4 8l4.6 4.6L16.6 8 18 9.4Z" />
      </svg>
    </span>
  );
}

export interface CollapsibleProps extends Omit<BaseCollapsible.Root.Props, "className"> {
  variant?: CollapsibleVariant;
  motion?: MotionProp;
  className?: string;
}

export function Collapsible({ className, variant = "plain", motion, ...props }: CollapsibleProps) {
  return (
    <CollapsibleContext value={{ variant, motion }}>
      <BaseCollapsible.Root
        data-slot="collapsible"
        data-variant={variant}
        data-motion={motion}
        className={cn("group/collapsible flex flex-col", rootVariants[variant], className)}
        {...props}
      />
    </CollapsibleContext>
  );
}

export interface CollapsibleTriggerProps extends Omit<BaseCollapsible.Trigger.Props, "className"> {
  /** Leading icon before the label. */
  icon?: React.ReactNode;
  /** Optional secondary line under the trigger label. */
  supportingText?: React.ReactNode;
  /** Short trailing summary or badge shown before the indicator (e.g. `"3 items"`). */
  meta?: React.ReactNode;
  /** Built-in open/close indicator. Defaults to `"none"` on `plain`, `"plus"` on `pill`, and `"chevron"` otherwise. */
  indicator?: CollapsibleIndicator;
  className?: string;
}

export function CollapsibleTrigger({
  className,
  icon,
  supportingText,
  meta,
  indicator: indicatorProp,
  children,
  disabled,
  ref,
  ...props
}: CollapsibleTriggerProps) {
  const { variant, motion } = React.useContext(CollapsibleContext);
  const local = React.useRef<HTMLButtonElement>(null);
  useFluidPress(local, motion, variant !== "plain" && !disabled);

  const indicator = indicatorProp ?? defaultIndicator(variant);
  const structured = variant !== "plain" || icon !== undefined || supportingText !== undefined || meta !== undefined || indicator !== "none";
  const isGhost = variant === "ghost";

  return (
    <BaseCollapsible.Trigger
      ref={useComposedRef(local, ref)}
      data-slot="collapsible-trigger"
      disabled={disabled}
      className={cn(
        "group focus-ring cursor-pointer select-none",
        "disabled:cursor-default data-disabled:cursor-default data-disabled:opacity-(--ex-disabled-content)",
        triggerVariants[variant],
        className,
      )}
      {...props}
    >
      {structured ? (
        isGhost ? (
          <>
            {indicator !== "none" && <Indicator kind={indicator} variant={variant} />}
            {icon && <span className="flex shrink-0 text-on-surface-variant [&_svg]:size-4.5">{icon}</span>}
            <span>{children}</span>
            {meta && <span className="rounded-shape-full bg-surface-container-high px-2 py-0.5 text-label-small text-on-surface-variant">{meta}</span>}
          </>
        ) : (
          <>
            {icon && (
              <span
                className={cn(
                  "flex shrink-0 [&_svg]:size-5",
                  variant === "tonal" ? "text-current/80" : "text-on-surface-variant",
                )}
              >
                {icon}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-title-small text-current">{children}</span>
              {supportingText && (
                <span
                  className={cn(
                    "text-body-small",
                    variant === "tonal" ? "text-current/75" : "text-on-surface-variant",
                  )}
                >
                  {supportingText}
                </span>
              )}
            </span>
            {meta && (
              <span
                className={cn(
                  "shrink-0 rounded-shape-full px-2.5 py-0.5 text-label-small",
                  variant === "tonal"
                    ? "bg-surface/40 text-current"
                    : "bg-surface-container-highest text-on-surface-variant",
                )}
              >
                {meta}
              </span>
            )}
            {indicator !== "none" && <Indicator kind={indicator} variant={variant} />}
          </>
        )
      ) : (
        children
      )}
    </BaseCollapsible.Trigger>
  );
}

export interface CollapsiblePanelProps extends Omit<BaseCollapsible.Panel.Props, "className"> {
  className?: string;
}

export function CollapsiblePanel({ className, children, ...props }: CollapsiblePanelProps) {
  const { variant } = React.useContext(CollapsibleContext);
  const panelClasses = cn(
    "h-(--collapsible-panel-height) w-full overflow-hidden",
    "transition-[height,opacity] spring-spatial-default",
    "data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0",
    "[&[hidden]:not([hidden='until-found'])]:hidden",
  );

  if (variant === "plain") {
    return (
      <BaseCollapsible.Panel data-slot="collapsible-panel" className={cn(panelClasses, className)} {...props}>
        {children}
      </BaseCollapsible.Panel>
    );
  }

  return (
    <BaseCollapsible.Panel data-slot="collapsible-panel" className={panelClasses} {...props}>
      <div
        data-slot="collapsible-content"
        className={cn(
          "transition-transform spring-spatial-default group-data-starting-style/collapsible:-translate-y-1",
          contentVariants[variant],
          className,
        )}
      >
        {children}
      </div>
    </BaseCollapsible.Panel>
  );
}
