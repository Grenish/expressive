"use client";

import * as React from "react";
import { DirectionProvider, type TextDirection, useDirection } from "@base-ui/react/direction-provider";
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
 * `scrollbar={false}` leaves the scrollbar out; keep `fade` on then, so people
 * can still tell there's more.
 * `viewportRef` reaches the element that actually scrolls, for scrollTo() or
 * scroll listeners.
 */

export interface ScrollAreaProps extends Omit<BaseScrollArea.Root.Props, "className"> {
  /** Which way it scrolls. */
  orientation?: "vertical" | "horizontal" | "both";
  /** Show the scrollbar while scrolling or hovering. It scrolls the same without one. */
  scrollbar?: boolean;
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
// Base UI's start and end follow the text direction, so the gradient does too.
const fadeX = {
  ltr: "[mask-image:linear-gradient(to_right,transparent_0,black_min(2rem,var(--scroll-area-overflow-x-start,0px)),black_calc(100%-min(2rem,var(--scroll-area-overflow-x-end,0px))),transparent_100%)]",
  rtl: "[mask-image:linear-gradient(to_left,transparent_0,black_min(2rem,var(--scroll-area-overflow-x-start,0px)),black_calc(100%-min(2rem,var(--scroll-area-overflow-x-end,0px))),transparent_100%)]",
};

/**
 * Base UI takes the direction from a provider and ignores `dir` on the page. In
 * right-to-left it would then read every scroll as an overscroll: the thumb
 * shrinks in place and the fade never moves. So read it off the element.
 */
function usePageDirection(element: React.RefObject<HTMLElement | null>) {
  const [direction, setDirection] = React.useState<TextDirection>(useDirection());
  React.useLayoutEffect(() => {
    const read = () => {
      if (element.current) setDirection(getComputedStyle(element.current).direction === "rtl" ? "rtl" : "ltr");
    };
    read();
    // `dir` can sit on any ancestor, and change while the page is open.
    const observer = new MutationObserver(read);
    observer.observe(document.documentElement, { subtree: true, attributeFilter: ["dir"] });
    return () => observer.disconnect();
  }, [element]);
  return direction;
}

export function ScrollArea({
  ref,
  className,
  orientation = "vertical",
  scrollbar = true,
  fade = false,
  viewportRef,
  contentRef,
  viewportProps,
  children,
  ...props
}: ScrollAreaProps) {
  const { className: viewportClassName, ...viewport } = viewportProps ?? {};
  const root = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => root.current!, []);
  const direction = usePageDirection(root);
  return (
    <DirectionProvider direction={direction}>
      <BaseScrollArea.Root
        ref={root}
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
            fade && orientation === "horizontal" && fadeX[direction],
            viewportClassName,
          )}
          {...viewport}
        >
          <BaseScrollArea.Content ref={contentRef} data-slot="scroll-area-content" className={cn(orientation !== "vertical" && "min-w-fit")}>
            {children}
          </BaseScrollArea.Content>
        </BaseScrollArea.Viewport>
        {scrollbar && orientation !== "horizontal" && <ScrollBar orientation="vertical" />}
        {scrollbar && orientation !== "vertical" && <ScrollBar orientation="horizontal" />}
        {scrollbar && orientation === "both" && <BaseScrollArea.Corner />}
      </BaseScrollArea.Root>
    </DirectionProvider>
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
