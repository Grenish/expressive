"use client";

import * as React from "react";
import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";
import { cn } from "@/registry/lib/utils";
import { useGooPop } from "@/registry/lib/use-goo";

/*
 * Bottom navigation bar (M3 Expressive "flexible" bar). Items are links:
 * pass `render={<a href="/inbox" />}` (or your router's Link) and mark the
 * current page with `active`. The active indicator pill springs open from the
 * icon's center.
 *
 *   <NavigationBar>                          vertical items, docked
 *   <NavigationBar layout="auto">             horizontal items once the bar is wide
 *   <NavigationBar variant="floating" labels="selected">
 *
 * - `layout`: `vertical` (icon over label, compact windows), `horizontal`
 *   (icon and label in one pill, M3 Expressive's medium-window items) or
 *   `auto` (horizontal from 600px of bar width, by container query, so the
 *   server render already matches; docked bars only, since a floating bar
 *   takes its width from its items).
 * - `labels`: `always`, `selected` (only the active item's label shows; the
 *   others keep their space, so nothing jumps) or `none` (icons only; the
 *   label still names the link).
 * - `variant`: `docked` (full width, padded for the phone's home indicator)
 *   or `floating` (a pill that hovers above content).
 */

type Layout = "vertical" | "horizontal" | "auto";
type Labels = "always" | "selected" | "none";

export interface NavigationBarProps extends React.ComponentProps<"nav"> {
  /** Accessible name for the landmark. */
  "aria-label"?: string;
  layout?: Layout;
  labels?: Labels;
  variant?: "docked" | "floating";
}

export function NavigationBar({
  className,
  children,
  layout = "vertical",
  labels = "always",
  variant = "docked",
  "aria-label": ariaLabel = "Main",
  ...props
}: NavigationBarProps) {
  const floating = variant === "floating";
  return (
    <nav
      data-slot="navigation-bar"
      data-layout={layout}
      data-labels={labels}
      data-variant={variant}
      data-goo=""
      aria-label={ariaLabel}
      className={cn(
        "group/bar relative isolate flex items-stretch bg-surface-container text-on-surface-variant",
        floating
          ? "mx-auto h-16 w-fit max-w-full gap-1 rounded-shape-full px-2 shadow-elevation-3"
          : // Docked bars are the container `layout="auto"` measures (a floating bar sizes to its items, so it can't be one).
            "@container/bar box-content h-16 w-full justify-around pb-[env(safe-area-inset-bottom)]",
        className,
      )}
      {...props}
    >
      {children}
    </nav>
  );
}

export interface NavigationItemProps extends useRender.ComponentProps<"a"> {
  icon: React.ReactNode;
  /** Shown instead of `icon` when active (usually the filled variant). */
  activeIcon?: React.ReactNode;
  label: React.ReactNode;
  active?: boolean;
  /** Small dot or count on the icon, e.g. `badge={3}` or `badge` for a dot. Counts over 999 show "999+". */
  badge?: boolean | number | string;
}

export function Badge({ value }: { value: NonNullable<NavigationItemProps["badge"]> }) {
  if (value === false) return null;
  const dot = value === true;
  const text = typeof value === "number" && value > 999 ? "999+" : value;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute rounded-shape-full bg-error text-label-small text-on-error tabular-nums",
        dot ? "top-0.5 left-[calc(50%+6px)] size-1.5" : "-top-0.5 left-[calc(50%+2px)] flex h-4 min-w-4 items-center justify-center px-1",
      )}
    >
      {dot ? null : text}
    </span>
  );
}

/*
 * Layout classes. Horizontal styles apply under `layout="horizontal"`, or
 * under `layout="auto"` once the bar is at least 600px wide (the container
 * query), so both are spelled out in full for Tailwind to see.
 */
const item = cn(
  "group focus-ring flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-shape-medium text-label-medium",
  "data-active:text-on-surface",
  // Docked items share the width; floating ones size to their content.
  "group-data-[variant=docked]/bar:flex-1 group-data-[variant=floating]/bar:px-1",
  // No gap or padding here: the label carries its own top space, so when it collapses the icon centers.
);

const pill = cn(
  "relative flex h-8 w-14 shrink-0 items-center justify-center [&_svg]:size-6",
  // Floating vertical items get a slightly wider pill (a floating bar never switches to horizontal on its own).
  "group-data-[variant=floating]/bar:group-data-[layout=vertical]/bar:w-16 group-data-[variant=floating]/bar:group-data-[layout=auto]/bar:w-16",
  "group-data-[layout=horizontal]/bar:h-10 group-data-[layout=horizontal]/bar:w-max group-data-[layout=horizontal]/bar:px-4",
  "group-data-[layout=auto]/bar:@min-[37.5rem]/bar:h-10 group-data-[layout=auto]/bar:@min-[37.5rem]/bar:w-max group-data-[layout=auto]/bar:@min-[37.5rem]/bar:px-4",
);

/**
 * The label under the icon (vertical items). A one-row grid, so with
 * `labels="selected"` the inactive labels collapse (0fr) and their icons sit
 * centred; the active label grows in on the spring and lifts its icon.
 */
const labelBelow = cn(
  "grid max-w-full grid-rows-[1fr] pt-1 transition-[grid-template-rows,opacity,padding] spring-spatial-fast",
  "group-data-[layout=horizontal]/bar:hidden group-data-[layout=auto]/bar:@min-[37.5rem]/bar:hidden",
  "group-data-[labels=selected]/bar:not-group-data-active:grid-rows-[0fr] group-data-[labels=selected]/bar:not-group-data-active:pt-0 group-data-[labels=selected]/bar:not-group-data-active:opacity-0",
  "group-data-[labels=none]/bar:hidden!",
);

/**
 * The label beside the icon, inside the pill (horizontal items). With
 * `labels="selected"` it grows out of the pill on the spring as the item
 * becomes active (a 0fr → 1fr grid track).
 */
const labelInside = cn(
  "relative hidden grid-cols-[1fr] text-label-large transition-[grid-template-columns,opacity] spring-spatial-fast",
  "group-data-active:font-bold group-data-active:text-on-secondary-container",
  "group-data-[layout=horizontal]/bar:grid group-data-[layout=auto]/bar:@min-[37.5rem]/bar:grid",
  "group-data-[labels=selected]/bar:not-group-data-active:grid-cols-[0fr] group-data-[labels=selected]/bar:not-group-data-active:opacity-0",
  "group-data-[labels=none]/bar:hidden!",
);

export function NavigationBarItem({ className, icon, activeIcon, label, active = false, badge, render, ref, ...props }: NavigationItemProps) {
  const root = React.useRef<HTMLAnchorElement>(null);
  const indicator = React.useRef<HTMLSpanElement>(null);
  // Fluid: the indicator swells open with a jelly wobble. Gooey: it travels here from the old item.
  useGooPop(root, { attributes: ["data-active"], target: indicator, from: 0.35 });
  return useRender({
    defaultTagName: "a",
    render,
    ref: [root, ref].filter(Boolean) as React.Ref<HTMLAnchorElement>[],
    props: mergeProps<"a">(
      {
        "data-slot": "navigation-bar-item",
        "data-active": active ? "" : undefined,
        "aria-current": active ? "page" : undefined,
        className: cn(item, className),
        children: (
          <>
            <span className={pill}>
              {/* Active indicator, plus a state layer that follows its shape. */}
              <span
                ref={indicator}
                aria-hidden="true"
                className="absolute inset-0 scale-x-[0.4] rounded-shape-full bg-secondary-container opacity-0 transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast group-data-active:scale-x-100 group-data-active:opacity-100 fluid:transition-opacity"
              />
              <span aria-hidden="true" className="state-layer absolute inset-0 rounded-shape-full group-hover:before:opacity-(--ex-state-hover) group-active:before:opacity-(--ex-state-pressed)" />
              <span className="relative flex h-8 w-6 items-center justify-center group-data-active:text-on-secondary-container">
                {active && activeIcon ? activeIcon : icon}
                {/* The badge sits on a 56×32 box centred on the icon, the same spot in both layouts. */}
                {badge !== undefined && (
                  <span className="pointer-events-none absolute inset-y-0 -inset-x-4">
                    <Badge value={badge} />
                  </span>
                )}
              </span>
              <span aria-hidden="true" className={labelInside}>
                <span className="truncate ps-1">{label}</span>
              </span>
            </span>
            <span aria-hidden="true" className={labelBelow}>
              <span className="min-h-0 truncate px-1 group-data-active:font-bold">{label}</span>
            </span>
            {/* The link's name: one copy for assistive tech, whatever the layout and label mode show. */}
            <span className="sr-only">{label}</span>
          </>
        ),
      } as React.ComponentProps<"a">,
      props,
    ),
  });
}
