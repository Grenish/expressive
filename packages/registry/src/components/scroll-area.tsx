"use client";

import * as React from "react";
import { ScrollArea as BaseScrollArea } from "@base-ui/react/scroll-area";
import { cn } from "@/registry/lib/utils";

/*
 * A native scroll container with slim overlay scrollbars that appear while
 * you scroll or hover. Scrolling stays native (wheel, touch momentum,
 * keyboard, find-in-page); only the scrollbars are drawn by us.
 *
 *   <ScrollArea className="h-72">…long content…</ScrollArea>
 *
 * Give it a height (or let a flex parent size it). `fade` softens the edges
 * where more content is hidden, which suits chat logs and long lists.
 * `viewportRef` reaches the element that actually scrolls, for scrollTo() or
 * scroll listeners.
 */

export interface ScrollAreaProps extends Omit<BaseScrollArea.Root.Props, "className"> {
  /** Which scrollbars to show. */
  orientation?: "vertical" | "horizontal" | "both";
  /** Fade the content out at edges that have more to scroll to. */
  fade?: boolean;
  /** The scrolling element. */
  viewportRef?: React.Ref<HTMLDivElement>;
  /** The element wrapping the content, e.g. to observe its size. */
  contentRef?: React.Ref<HTMLDivElement>;
  viewportProps?: Omit<BaseScrollArea.Viewport.Props, "className" | "children"> & { className?: string };
  className?: string;
}

const fadeY =
  "[mask-image:linear-gradient(to_bottom,transparent_0,black_min(2rem,var(--scroll-area-overflow-y-start,0px)),black_calc(100%-min(2rem,var(--scroll-area-overflow-y-end,0px))),transparent_100%)]";
const fadeX =
  "[mask-image:linear-gradient(to_right,transparent_0,black_min(2rem,var(--scroll-area-overflow-x-start,0px)),black_calc(100%-min(2rem,var(--scroll-area-overflow-x-end,0px))),transparent_100%)]";

export function ScrollArea({
  className,
  orientation = "vertical",
  fade = false,
  viewportRef,
  contentRef,
  viewportProps,
  children,
  ...props
}: ScrollAreaProps) {
  const { className: viewportClassName, ...viewport } = viewportProps ?? {};
  return (
    <BaseScrollArea.Root
      data-slot="scroll-area"
      className={cn(
        "relative flex min-h-0 overflow-hidden",
        // The viewport is the focusable part; ring the whole area when it has keyboard focus.
        "has-[>[data-slot=scroll-area-viewport]:focus-visible]:[outline:var(--ex-focus-ring-width)_solid_var(--ex-focus-ring-color)]",
        className,
      )}
      {...props}
    >
      <BaseScrollArea.Viewport
        ref={viewportRef}
        data-slot="scroll-area-viewport"
        className={cn(
          "min-h-0 w-full flex-1 overscroll-contain rounded-[inherit] outline-none",
          fade && orientation !== "horizontal" && fadeY,
          fade && orientation === "horizontal" && fadeX,
          viewportClassName,
        )}
        {...viewport}
      >
        <BaseScrollArea.Content ref={contentRef} data-slot="scroll-area-content" className={cn(orientation !== "vertical" && "min-w-fit")}>
          {children}
        </BaseScrollArea.Content>
      </BaseScrollArea.Viewport>
      {orientation !== "horizontal" && <ScrollBar orientation="vertical" />}
      {orientation !== "vertical" && <ScrollBar orientation="horizontal" />}
      {orientation === "both" && <BaseScrollArea.Corner />}
    </BaseScrollArea.Root>
  );
}

export interface ScrollBarProps extends Omit<BaseScrollArea.Scrollbar.Props, "className"> {
  className?: string;
}

/** One scrollbar. <ScrollArea> renders these for you; use it when composing Base UI's parts yourself. */
export function ScrollBar({ className, orientation = "vertical", ...props }: ScrollBarProps) {
  return (
    <BaseScrollArea.Scrollbar
      data-slot="scroll-bar"
      orientation={orientation}
      className={cn(
        "group/scrollbar flex touch-none select-none p-0.5",
        "pointer-events-none opacity-0 transition-[opacity,width,height] spring-effects-default",
        "data-hovering:pointer-events-auto data-hovering:opacity-100 data-scrolling:pointer-events-auto data-scrolling:opacity-100",
        orientation === "vertical" ? "w-2.5 hover:w-3.5" : "h-2.5 flex-col hover:h-3.5",
        className,
      )}
      {...props}
    >
      <BaseScrollArea.Thumb
        data-slot="scroll-bar-thumb"
        className={cn(
          "rounded-shape-full bg-outline transition-colors spring-effects-fast group-hover/scrollbar:bg-on-surface-variant",
          orientation === "vertical" ? "w-full" : "h-full",
        )}
      />
    </BaseScrollArea.Scrollbar>
  );
}
