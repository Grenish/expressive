"use client";

import * as React from "react";
import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";
import { cn } from "@/registry/lib/utils";
import { Badge, type NavigationItemProps } from "@/registry/components/navigation-bar";
import { useGooPop } from "@/registry/lib/use-goo";

/*
 * Navigation rail for medium and larger screens. Collapsed (96px) it shows
 * icons with labels below; `expanded` widens it to 240px and puts each label
 * beside its icon, like the M3 Expressive expanded rail.
 *
 * Expanding and collapsing is one continuous motion: the rail's padding never
 * changes, so icons and the header stay where they are while the width springs.
 * Each item's indicator grows from the pill around the icon to the full row on
 * the same spring, and the two labels (under the icon, beside it) crossfade.
 * Nothing switches layout mid-animation, so nothing overflows or jumps.
 */

export interface NavigationRailProps extends React.ComponentProps<"nav"> {
  expanded?: boolean;
  /**
   * Top slot for a menu button and/or FAB. Items are centered on the icon
   * column; anything wider (an extended FAB) lines up with its leading edge.
   */
  header?: React.ReactNode;
  "aria-label"?: string;
}

export function NavigationRail({ className, expanded = false, header, children, "aria-label": ariaLabel = "Main", ...props }: NavigationRailProps) {
  return (
    <nav
      data-slot="navigation-rail"
      data-expanded={expanded ? "" : undefined}
      aria-label={ariaLabel}
      className={cn(
        "group/rail flex h-full w-24 shrink-0 flex-col overflow-x-clip px-5 py-6 text-on-surface-variant",
        "transition-[width] spring-spatial-default data-expanded:w-60",
        className,
      )}
      {...props}
    >
      {header && <div className="mb-6 grid grid-cols-[3.5rem] gap-4 [justify-items:safe_center]">{header}</div>}
      <div data-goo="" className="relative isolate flex flex-col gap-1">
        {children}
      </div>
    </nav>
  );
}

export function NavigationRailItem({ className, icon, activeIcon, label, active = false, badge, render, ref, ...props }: NavigationItemProps) {
  const root = React.useRef<HTMLAnchorElement>(null);
  const indicator = React.useRef<HTMLSpanElement>(null);
  // Fluid: the indicator swells open with a jelly wobble. Gooey: it travels here from the old item.
  useGooPop(root, { attributes: ["data-active"], target: indicator, from: 0.4 });
  return useRender({
    defaultTagName: "a",
    render,
    ref: [root, ref].filter(Boolean) as React.Ref<HTMLAnchorElement>[],
    props: mergeProps<"a">(
      {
        "data-slot": "navigation-rail-item",
        "data-active": active ? "" : undefined,
        "aria-current": active ? "page" : undefined,
        className: cn(
          "group focus-ring relative block h-15 w-full shrink-0 cursor-pointer rounded-shape-full text-start",
          "transition-[height] spring-spatial-default group-data-expanded/rail:h-14",
          "data-active:text-on-surface",
          className,
        ),
        children: (
          <>
            {/* Indicator and state layer share one box: the pill around the icon, growing to the whole row when expanded. */}
            <span
              aria-hidden="true"
              className="absolute start-0 top-1 h-8 w-14 transition-[top,width,height] spring-spatial-default group-data-expanded/rail:top-0 group-data-expanded/rail:h-14 group-data-expanded/rail:w-full"
            >
              <span
                ref={indicator}
                className="absolute inset-0 scale-x-[0.4] rounded-shape-full bg-secondary-container opacity-0 transition-[transform,translate,scale,rotate,opacity] spring-spatial-fast group-data-active:scale-x-100 group-data-active:opacity-100 fluid:transition-opacity"
              />
              <span className="state-layer absolute inset-0 rounded-shape-full group-hover:before:opacity-(--ex-state-hover) group-active:before:opacity-(--ex-state-pressed)" />
            </span>
            {/* The icon keeps its column; it only drifts down to the row's center. */}
            <span className="absolute start-0 top-1 flex h-8 w-14 items-center justify-center transition-[top] spring-spatial-default group-data-expanded/rail:top-3 [&_svg]:size-6">
              <span className="relative flex group-data-active:text-on-secondary-container">{active && activeIcon ? activeIcon : icon}</span>
              {badge !== undefined && <Badge value={badge} />}
            </span>
            {/* Collapsed label, under the icon (as wide as the rail). Fades out at once, back in after the rail has narrowed. */}
            <span
              aria-hidden="true"
              className="absolute -start-5 top-10 w-24 truncate px-1 text-center text-label-medium opacity-100 transition-opacity delay-100 spring-effects-default group-data-active:font-bold group-data-expanded/rail:opacity-0 group-data-expanded/rail:delay-0"
            >
              {label}
            </span>
            {/* Expanded label, beside the icon. Its box widens with the rail; the end edge fades rather than cutting off. */}
            <span className="absolute inset-y-0 start-13 end-4 flex items-center overflow-hidden [mask-image:linear-gradient(to_right,#000_calc(100%-1rem),transparent)] rtl:[mask-image:linear-gradient(to_left,#000_calc(100%-1rem),transparent)]">
              <span className="whitespace-nowrap text-label-large opacity-0 transition-opacity spring-effects-default group-data-active:font-bold group-data-active:text-on-secondary-container group-data-expanded/rail:opacity-100 group-data-expanded/rail:delay-75">
                {label}
              </span>
            </span>
          </>
        ),
      } as React.ComponentProps<"a">,
      props,
    ),
  });
}
