"use client";

import * as React from "react";
import { getSpring } from "@/registry/tokens/motion";
import { Grain } from "@/registry/components/shaders/grain";
import { type ShaderColor, seededRandom, shaderColor, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import { type Spring, type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface MeshGradientProps extends React.ComponentProps<"div"> {
  /** Blob colors, bottom to top: color roles or any CSS color. One blob per color. */
  colors?: ShaderColor[];
  /** The color under the blobs. */
  background?: ShaderColor;
  /** Animation speed; 1 is a slow drift, 0 holds still. */
  speed?: number;
  /** Organic distortion of the blobs' edges, 0 to 1. Costs a turbulence filter per frame. */
  warp?: number;
  /** Film grain on top, 0 to 1. Also hides gradient banding. */
  grain?: number;
  /** Rearranges the blobs. Same seed, same layout, on the server and the client. */
  seed?: number;
  /** The top blob follows the pointer. */
  interactive?: boolean;
  /** Pause the drift. */
  playing?: boolean;
  motion?: MotionProp;
}

interface Blob {
  x: number;
  y: number;
  r: number;
  aspect: number;
  angle: number;
  /** Orbit: amplitudes (viewBox units), frequencies (cycles per second at speed 1), phases. */
  ax: number;
  ay: number;
  fx: number;
  fy: number;
  px: number;
  py: number;
  spin: number;
  breathe: number;
}

function layout(count: number, seed: number): Blob[] {
  const random = seededRandom(seed * 7919 + count);
  return Array.from({ length: count }, (_, i) => {
    // Spread the anchors around the center so every corner gets some color.
    const around = (i / count) * Math.PI * 2 + random() * 0.9;
    const distance = 16 + random() * 26;
    return {
      x: 50 + Math.cos(around) * distance,
      y: 50 + Math.sin(around) * distance,
      r: 34 + random() * 24,
      aspect: 0.55 + random() * 0.6,
      angle: random() * 360,
      ax: 10 + random() * 16,
      ay: 8 + random() * 16,
      fx: 0.018 + random() * 0.03,
      fy: 0.016 + random() * 0.03,
      px: random() * Math.PI * 2,
      py: random() * Math.PI * 2,
      spin: (random() - 0.5) * 10,
      breathe: random() * Math.PI * 2,
    };
  });
}

/** Where a blob is `time` seconds into its orbit. */
function place(blob: Blob, time: number) {
  const tau = Math.PI * 2;
  return {
    x: blob.x + blob.ax * Math.sin(time * blob.fx * tau + blob.px),
    y: blob.y + blob.ay * Math.cos(time * blob.fy * tau + blob.py),
    angle: blob.angle + time * blob.spin,
    scale: 1 + 0.14 * Math.sin(time * 0.11 * tau + blob.breathe),
  };
}

const transform = (x: number, y: number, angle: number, scale: number, blob: Blob) =>
  `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(2)}) scale(${scale.toFixed(4)} ${(scale * blob.aspect).toFixed(4)})`;

/** Gaussian-like falloff: a soft blob with no visible edge. */
const STOPS = [
  [0, 1],
  [0.18, 0.92],
  [0.36, 0.72],
  [0.54, 0.45],
  [0.72, 0.2],
  [0.88, 0.06],
  [1, 0],
] as const;

/*
 * A drifting multi-color gradient from the theme's color roles, for heroes,
 * cards and empty states. Children render on top:
 *   <MeshGradient className="rounded-shape-extra-large p-12" grain={0.2}>
 *     <h1 className="text-display-large text-on-primary-container">Hello</h1>
 *   </MeshGradient>
 * Each blob is a radial gradient moving on its own slow orbit; nothing is
 * blurred, so it stays cheap. Holds still with reduced motion.
 */
export function MeshGradient({
  colors = ["primary-container", "tertiary-container", "secondary-container", "primary-fixed-dim", "tertiary-fixed-dim"],
  background = "surface-container",
  speed = 1,
  warp = 0,
  grain = 0,
  seed = 1,
  interactive = false,
  playing = true,
  motion,
  className,
  children,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...props
}: MeshGradientProps) {
  const id = useShaderId("mesh");
  const ref = React.useRef<HTMLDivElement>(null);
  const blobRefs = React.useRef<Array<SVGEllipseElement | null>>([]);
  const turbulenceRef = React.useRef<SVGFETurbulenceElement>(null);
  const blobs = React.useMemo(() => layout(colors.length, seed), [colors.length, seed]);

  const clock = React.useRef(0);
  const pointer = React.useRef<{ x: number; y: number } | null>(null);
  const follow = React.useRef<{ x: SpringState; y: SpringState } | null>(null);
  const followSpring = React.useRef<Spring>(getSpring("expressive", "spatial", "slow"));

  const { wake } = useShaderLoop(
    ref,
    (_, delta) => {
      if (playing) clock.current += delta * speed;
      const time = clock.current;
      let settled = true;
      blobs.forEach((blob, i) => {
        const at = place(blob, time);
        let { x, y } = at;
        // The top blob springs toward the pointer, then back into its orbit.
        if (interactive && i === blobs.length - 1) {
          const target = pointer.current ?? { x, y };
          const state = (follow.current ??= { x: { value: x, velocity: 0 }, y: { value: y, velocity: 0 } });
          stepSpring(state.x, target.x, followSpring.current, delta);
          stepSpring(state.y, target.y, followSpring.current, delta);
          settled = !pointer.current && springSettled(state.x, target.x, 100) && springSettled(state.y, target.y, 100);
          if (settled) follow.current = null;
          x = state.x.value;
          y = state.y.value;
        }
        blobRefs.current[i]?.setAttribute("transform", transform(x, y, at.angle, at.scale, blob));
      });
      if (warp > 0) {
        const f = 0.016 + 0.0025 * Math.sin(time * 0.35);
        turbulenceRef.current?.setAttribute("baseFrequency", `${f.toFixed(5)} ${(f * 1.4).toFixed(5)}`);
      }
      return !settled;
    },
    { playing: playing && speed > 0, motion },
  );

  return (
    <div
      ref={ref}
      data-slot="mesh-gradient"
      className={cn("relative isolate overflow-hidden", className)}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        const scheme = resolveScheme(ref.current, motion);
        followSpring.current = getSpring(scheme === "none" ? "expressive" : scheme, "spatial", "slow", ref.current);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!interactive) return;
        const box = event.currentTarget.getBoundingClientRect();
        pointer.current = { x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 };
        wake();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        pointer.current = null;
      }}
      {...props}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
          <defs>
            {colors.map((color, i) => (
              <radialGradient key={i} id={`${id}-${i}`}>
                {STOPS.map(([offset, opacity]) => (
                  <stop key={offset} offset={offset} style={{ stopColor: shaderColor(color), stopOpacity: opacity }} />
                ))}
              </radialGradient>
            ))}
            {warp > 0 && (
              <filter id={`${id}-warp`} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
                <feTurbulence ref={turbulenceRef} type="fractalNoise" baseFrequency="0.016 0.0224" numOctaves={2} seed={seed} />
                <feDisplacementMap in="SourceGraphic" scale={warp * 42} xChannelSelector="R" yChannelSelector="G" />
              </filter>
            )}
          </defs>
          <rect width="100" height="100" style={{ fill: shaderColor(background) }} />
          <g filter={warp > 0 ? `url(#${id}-warp)` : undefined}>
            {blobs.map((blob, i) => {
              const at = place(blob, 0);
              return (
                <ellipse
                  key={i}
                  ref={(node) => {
                    blobRefs.current[i] = node;
                  }}
                  rx={blob.r}
                  ry={blob.r}
                  fill={`url(#${id}-${i})`}
                  transform={transform(at.x, at.y, at.angle, at.scale, blob)}
                />
              );
            })}
          </g>
        </svg>
        {grain > 0 && <Grain opacity={grain} />}
      </div>
      {children}
    </div>
  );
}
