"use client";

import * as React from "react";
import { isStill, seededRandom, svgDataUri } from "@/registry/lib/shader";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";
import { cn } from "@/registry/lib/utils";

export interface GrainProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** How strong the grain is, 0 to 1. */
  opacity?: number;
  /** Grain size in CSS pixels. Larger is coarser. */
  size?: number;
  /** How the grain mixes with what's under it. `overlay` and `soft-light` keep colors; `multiply` only darkens. */
  blend?: "overlay" | "soft-light" | "multiply" | "screen" | "normal";
  /** Flicker like film. Static with reduced motion. */
  animated?: boolean;
  /** Flicker rate, in frames per second. */
  fps?: number;
  motion?: MotionProp;
}

/** Side of the noise tile in CSS pixels. Big enough that the repeat never shows. */
const TILE = 192;

/** A tileable fractal-noise square in grayscale, centered on mid gray so `overlay` leaves the average color alone. */
export function grainTile(size = 1): string {
  const frequency = (0.82 / Math.max(size, 0.25)).toFixed(3);
  return svgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE}" height="${TILE}">` +
      `<filter id="g" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="3" stitchTiles="stitch"/>` +
      // Gray from the red channel, fully opaque, then stretched for contrast around 0.5.
      `<feColorMatrix values="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 0 0 0 0 1"/>` +
      `<feComponentTransfer><feFuncR type="linear" slope="2.4" intercept="-0.7"/><feFuncG type="linear" slope="2.4" intercept="-0.7"/><feFuncB type="linear" slope="2.4" intercept="-0.7"/></feComponentTransfer>` +
      `</filter><rect width="100%" height="100%" filter="url(#g)"/></svg>`,
  );
}

/*
 * Film grain over whatever sits behind it. Put it inside a positioned
 * container (it fills it with `absolute inset-0`):
 *   <div className="relative"><img … /><Grain opacity={0.2} /></div>
 * The noise is one SVG tile drawn once and repeated, and the flicker moves a
 * composited layer, so it stays cheap even full screen.
 */
export function Grain({
  opacity = 0.16,
  size = 1,
  blend = "overlay",
  animated = false,
  fps = 12,
  motion,
  className,
  style,
  ...props
}: GrainProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const layerRef = React.useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();
  const tile = React.useMemo(() => grainTile(size), [size]);

  React.useEffect(() => {
    const layer = layerRef.current;
    if (!animated || !layer || typeof layer.animate !== "function" || isStill(ref.current, motion, reducedMotion)) return;
    // Jump the layer between random offsets: every frame shows a different patch of the same noise.
    const random = seededRandom(7);
    const frames = Array.from({ length: 10 }, () => ({
      transform: `translate(${Math.round((random() - 0.5) * TILE)}px, ${Math.round((random() - 0.5) * TILE)}px)`,
      easing: "steps(1, end)",
    }));
    const animation = layer.animate([...frames, frames[0]!], { duration: (frames.length * 1000) / fps, iterations: Infinity });
    // Off screen, stop the compositor from ticking it.
    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => (entry?.isIntersecting ? animation.play() : animation.pause()))
        : undefined;
    if (ref.current) observer?.observe(ref.current);
    return () => {
      observer?.disconnect();
      animation.cancel();
    };
  }, [animated, fps, motion, reducedMotion]);

  return (
    <div
      ref={ref}
      aria-hidden
      data-slot="grain"
      data-animated={animated ? "" : undefined}
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
      style={{ opacity, mixBlendMode: blend, ...style }}
      {...props}
    >
      <div
        ref={layerRef}
        className={cn("absolute", animated && "will-change-transform")}
        style={{ inset: -TILE, backgroundImage: `url("${tile}")`, backgroundSize: `${TILE}px ${TILE}px` }}
      />
    </div>
  );
}
