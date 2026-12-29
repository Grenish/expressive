"use client";

import * as React from "react";
import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { type MarkName, createPen, measureLines, seedOf } from "@/registry/lib/ink";
import { type MotionProp, resolveScheme } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";
import { type SpringSpeed, getSpring } from "@/registry/tokens/motion";

/*
 * Marks up words the way you would with a pen: highlight them, underline them,
 * circle them, strike them out. The mark draws itself when it scrolls into view.
 *
 *   <p>Water it <TextMarker>on Sundays</TextMarker>, not <TextMarker variant="circle">daily</TextMarker>.</p>
 *
 * It stays part of the sentence: the text wraps as it always did, and the mark
 * goes along line by line. With `drawn` you decide when it's there:
 *
 *   <TextMarker variant="strike" drawn={done}>Book the train</TextMarker>
 *
 * Change `variant` and the ink melts into the new mark.
 */

export type TextMarkerVariant = MarkName;
export type TextMarkerColor = "primary" | "secondary" | "tertiary" | "error";

export interface TextMarkerProps extends useRender.ComponentProps<"mark"> {
  variant?: TextMarkerVariant;
  /** The ink. A highlight uses the role's container color, so the text on it stays readable. */
  color?: TextMarkerColor;
  /** Draw the mark, or take it back. Left out, it's drawn once, when it scrolls into view. */
  drawn?: boolean;
  /** Milliseconds to wait before drawing, so several marks can follow each other. */
  delay?: number;
  motion?: MotionProp;
}

const lines: Record<TextMarkerColor, string> = {
  primary: "fill-primary",
  secondary: "fill-secondary",
  tertiary: "fill-tertiary",
  error: "fill-error",
};
const highlights: Record<TextMarkerColor, { ink: string; text: string }> = {
  primary: { ink: "fill-primary-container", text: "text-on-primary-container" },
  secondary: { ink: "fill-secondary-container", text: "text-on-secondary-container" },
  tertiary: { ink: "fill-tertiary-container", text: "text-on-tertiary-container" },
  error: { ink: "fill-error-container", text: "text-on-error-container" },
};

export function TextMarker({
  variant = "highlight",
  color = "tertiary",
  drawn,
  delay = 0,
  motion,
  render,
  ref,
  className,
  style,
  children,
  ...props
}: TextMarkerProps) {
  const root = React.useRef<HTMLElement>(null);
  const pen = React.useRef<ReturnType<typeof createPen>>(null);
  const reducedMotion = useReducedMotion();
  // Every mark comes out a little different, but the same one each time.
  const seed = seedOf(React.useId());

  const [seen, setSeen] = React.useState(false);
  const waits = drawn === undefined && !seen;
  React.useEffect(() => {
    if (!waits) return;
    if (reducedMotion || typeof IntersectionObserver === "undefined") return setSeen(true);
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setSeen(true), { threshold: 0.5 });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, [waits, reducedMotion]);
  const inked = drawn ?? seen;

  const spring = (speed: SpringSpeed) => {
    const scheme = resolveScheme(root.current, motion);
    return reducedMotion || scheme === "none" ? null : getSpring(scheme, "spatial", speed, root.current);
  };
  const place = () => pen.current?.place(variant, measureLines(root.current!), seed, spring("slow"));
  const latest = React.useRef(place);

  // After every render: whatever changed around the text may have moved its line breaks.
  React.useLayoutEffect(() => {
    latest.current = place;
    pen.current ??= createPen(root.current!);
    place();
  });

  const arrived = React.useRef(false);
  React.useLayoutEffect(() => {
    // A mark that's there from the start isn't news, so it doesn't get drawn.
    pen.current!.draw(inked, arrived.current ? spring("slow") : null, delay);
    arrived.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of `inked` moves the pen
  }, [inked]);

  React.useEffect(() => {
    // Text breaks differently when the block it's in gets another width, or its font arrives.
    let block = root.current!.parentElement;
    while (block && getComputedStyle(block).display === "inline") block = block.parentElement;
    const again = () => latest.current();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(again);
    if (block) observer?.observe(block);
    document.fonts?.addEventListener("loadingdone", again);
    return () => {
      observer?.disconnect();
      document.fonts?.removeEventListener("loadingdone", again);
      pen.current?.stop();
    };
  }, []);

  const highlight = variant === "highlight" ? highlights[color] : null;
  // 1px wide, which tells `measureLines` how far an ancestor scales it. Important, because buttons and chips size any icon in them.
  const ink = (layer: string) => (
    <svg
      aria-hidden="true"
      data-slot="text-marker-ink"
      className={cn(
        "pointer-events-none absolute top-0 left-0 size-px! overflow-visible transition-[fill] spring-effects-default",
        highlight ? highlight.ink : lines[color],
        layer,
      )}
    >
      <path />
    </svg>
  );
  return useRender({
    defaultTagName: "mark",
    render,
    ref: [root, ref].filter(Boolean) as React.Ref<HTMLElement>[],
    props: mergeProps<"mark">(
      {
        className: cn(
          "relative isolate bg-transparent transition-colors spring-effects-default",
          // Letters the ink hasn't got to yet. The pen says which.
          "[&::highlight(text-marker-waiting)]:text-(--text-marker-was)",
          highlight && inked ? highlight.text : "text-inherit",
          className,
        ),
        // The text changes color when the ink gets there.
        style: inked && delay ? { transitionDelay: `${delay}ms`, ...style } : style,
        children: (
          <>
            {/* Two, as Firefox paints wrapped text line by line: ink that comes later would hide the lines above, whatever its z-index. */}
            {ink("-z-1")}
            {children}
            {ink("z-1")}
          </>
        ),
      },
      { ...props, "data-slot": "text-marker", "data-variant": variant, "data-drawn": inked ? "" : undefined, "data-motion": motion } as React.ComponentProps<"mark">,
    ),
  });
}
