"use client";

import * as React from "react";
import { type MaterialShapeName, shapePaths } from "@/registry/tokens/material-shapes";
import { getSpring } from "@/registry/tokens/motion";
import { type ShaderColor, seededRandom, shaderColor, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import { type Point, align, lerpPoints, samplePath, smoothPath } from "@/registry/lib/shape-morph";
import { type Spring, type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

/** Blur, then a steep alpha curve: soft edges that touch become one shape. */
function GooFilter({ id, strength, crisp = false, units }: { id: string; strength: number; crisp?: boolean; units?: { width: number; height: number } }) {
  const region = units
    ? { filterUnits: "userSpaceOnUse" as const, x: -strength * 4, y: -strength * 4, width: units.width + strength * 8, height: units.height + strength * 8 }
    : { x: "-25%", y: "-25%", width: "150%", height: "150%" };
  return (
    <filter id={id} {...region} colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation={strength} result="blur" />
      <feColorMatrix in="blur" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 24 -10" result="goo" />
      {/* Crisp: the original shapes, exact, over the goo that bridges them. */}
      {crisp && <feComposite in="SourceGraphic" in2="goo" operator="over" />}
    </filter>
  );
}

export interface GooProps extends React.ComponentProps<"div"> {
  /** How far apart things start to stick, in CSS pixels (the blur radius). */
  strength?: number;
  /** Draw the original content back on top of the goo, so shapes, text and icons stay sharp. */
  crisp?: boolean;
}

/*
 * Makes overlapping children melt into each other like liquid. Move things
 * close together (a FAB and its menu items, chips, dots of a loader) and
 * they bridge and split instead of overlapping:
 *   <Goo crisp><Fab … /><Fab className="translate-y-16" … /></Goo>
 * Works best on solid shapes; keep thin text out of it or pass `crisp`.
 */
export function Goo({ strength = 10, crisp = false, className, style, children, ...props }: GooProps) {
  const id = useShaderId("goo");
  return (
    <div data-slot="goo" className={cn("relative", className)} style={{ filter: `url(#${id})`, ...style }} {...props}>
      {children}
      <svg aria-hidden width="0" height="0" className="pointer-events-none absolute size-0 overflow-hidden">
        <GooFilter id={id} strength={strength} crisp={crisp} />
      </svg>
    </div>
  );
}

export interface GooBlobsProps extends React.ComponentProps<"div"> {
  /** Material shapes the blobs take, and morph between. */
  shapes?: MaterialShapeName[];
  /** Blob colors (roles or CSS colors), handed out in turn. */
  colors?: ShaderColor[];
  /** How many blobs. */
  count?: number;
  /** The color under the blobs. Transparent by default. */
  background?: ShaderColor;
  /** How eagerly blobs merge, 0 to 1. */
  strength?: number;
  /** Seconds between shape morphs; 0 turns morphing off. */
  morphEvery?: number;
  /** Drift speed; 1 is calm. */
  speed?: number;
  /** A blob follows the pointer and merges with the others. */
  interactive?: boolean;
  /** Rearranges the blobs. Same seed, same layout, on the server and the client. */
  seed?: number;
  playing?: boolean;
  motion?: MotionProp;
}

interface Blob {
  shape: MaterialShapeName;
  color: ShaderColor;
  /** Anchor in 0–1 of the box, orbit amplitudes in viewBox units. */
  x: number;
  y: number;
  size: number;
  ax: number;
  ay: number;
  fx: number;
  fy: number;
  px: number;
  py: number;
  angle: number;
  spin: number;
}

const HEIGHT = 100;
const outlines = new Map<MaterialShapeName, Point[] | null>();
const outline = (name: MaterialShapeName) => {
  if (!outlines.has(name)) outlines.set(name, samplePath(shapePaths[name]));
  return outlines.get(name)!;
};

function layout(count: number, shapes: MaterialShapeName[], colors: ShaderColor[], seed: number): Blob[] {
  const random = seededRandom(seed * 104729 + count);
  return Array.from({ length: count }, (_, i) => {
    // Anchors on a loose ring around the middle, orbits wide enough to cross: they keep meeting.
    const around = (i / count) * Math.PI * 2 + random() * 0.6;
    const reach = 0.12 + random() * 0.14;
    return {
      shape: shapes[i % shapes.length] ?? "circle",
      color: colors[i % colors.length] ?? "primary",
      x: Math.cos(around) * reach,
      y: Math.sin(around) * reach,
      size: 22 + random() * 14,
      ax: 0.1 + random() * 0.12,
      ay: 0.08 + random() * 0.1,
      fx: 0.03 + random() * 0.04,
      fy: 0.025 + random() * 0.04,
      px: random() * Math.PI * 2,
      py: random() * Math.PI * 2,
      angle: random() * 360,
      spin: (random() - 0.5) * 24,
    };
  });
}

/**
 * Anchors and orbits are fractions of the shorter side, centered, so the
 * cluster fits any aspect ratio and every blob stays in view.
 */
function place(blob: Blob, time: number, width: number) {
  const tau = Math.PI * 2;
  const unit = Math.min(width, HEIGHT);
  return {
    x: width / 2 + unit * (blob.x + blob.ax * Math.sin(time * blob.fx * tau + blob.px)),
    y: HEIGHT / 2 + unit * (blob.y + blob.ay * Math.cos(time * blob.fy * tau + blob.py)),
    angle: blob.angle + time * blob.spin,
  };
}

/** Shape paths are drawn in a 100 × 100 box; center them on (x, y) at `size`. */
const transform = (x: number, y: number, angle: number, size: number) =>
  `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angle.toFixed(1)}) scale(${(size / 100).toFixed(4)}) translate(-50 -50)`;

/*
 * Gooey Material shapes drifting, merging, pulling apart and morphing from
 * one shape into the next. A backdrop: children render on top.
 *   <GooBlobs className="h-80 rounded-shape-extra-large" interactive />
 */
export function GooBlobs({
  shapes = ["cookie-9", "circle", "soft-burst", "flower", "clover-4", "puffy"],
  colors = ["primary", "tertiary-fixed-dim", "primary-container", "primary-fixed-dim", "tertiary-container"],
  count = 6,
  background,
  strength = 0.5,
  morphEvery = 3.5,
  speed = 1,
  interactive = false,
  seed = 1,
  playing = true,
  motion,
  className,
  children,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ...props
}: GooBlobsProps) {
  const id = useShaderId("goo-blobs");
  const ref = React.useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const width = size ? (size.width / size.height) * HEIGHT : 160;
  const blobs = React.useMemo(() => layout(count, shapes, colors, seed), [count, shapes.join(), colors.join(), seed]);
  const pathRefs = React.useRef<Array<SVGPathElement | null>>([]);
  const pointerRef = React.useRef<SVGPathElement>(null);
  // Small next to the shapes (22–36 units), so cookies stay cookies and only near neighbors bridge.
  const blur = 1 + strength * 4;

  const live = React.useRef({
    clock: 0,
    nextMorph: morphEvery,
    morphs: 0,
    current: [] as MaterialShapeName[],
    morphing: new Map<number, { from: Point[]; to: Point[]; target: MaterialShapeName; progress: SpringState }>(),
    pointer: null as { x: number; y: number } | null,
    follow: { x: { value: 0, velocity: 0 }, y: { value: 0, velocity: 0 }, scale: { value: 0, velocity: 0 } },
    spatial: getSpring("expressive", "spatial", "slow") as Spring,
  });
  React.useEffect(() => {
    live.current.current = blobs.map((blob) => blob.shape);
    live.current.morphing.clear();
  }, [blobs]);

  const { wake } = useShaderLoop(
    ref,
    (_, delta) => {
      const state = live.current;
      if (playing) state.clock += delta * speed;
      const time = state.clock;

      // Every few seconds the next blob turns into another shape.
      if (playing && morphEvery > 0 && shapes.length > 1 && time >= state.nextMorph) {
        state.nextMorph = time + morphEvery;
        const index = state.morphs++ % blobs.length;
        const from = state.current[index] ?? blobs[index]!.shape;
        const target = shapes[(shapes.indexOf(from) + 1 + (index % 2)) % shapes.length]!;
        const a = outline(from);
        const b = outline(target);
        if (a && b && target !== from) {
          state.morphing.set(index, { from: a, to: align(a, b), target, progress: { value: 0, velocity: 0 } });
        }
      }

      blobs.forEach((blob, i) => {
        const at = place(blob, time, width);
        const path = pathRefs.current[i];
        if (!path) return;
        path.setAttribute("transform", transform(at.x, at.y, at.angle, blob.size));
        const morph = state.morphing.get(i);
        if (!morph) return;
        stepSpring(morph.progress, 1, state.spatial, delta);
        if (springSettled(morph.progress, 1, 1)) {
          state.morphing.delete(i);
          state.current[i] = morph.target;
          path.setAttribute("d", shapePaths[morph.target]);
        } else {
          path.setAttribute("d", smoothPath(lerpPoints(morph.from, morph.to, morph.progress.value)));
        }
      });

      // The pointer blob grows in under the pointer and melts away when it leaves.
      const follow = state.follow;
      let settled = true;
      if (interactive && pointerRef.current) {
        if (state.pointer) {
          stepSpring(follow.x, state.pointer.x, state.spatial, delta);
          stepSpring(follow.y, state.pointer.y, state.spatial, delta);
        }
        stepSpring(follow.scale, state.pointer ? 1 : 0, state.spatial, delta);
        settled = !state.pointer && springSettled(follow.scale, 0, 1);
        pointerRef.current.setAttribute("transform", transform(follow.x.value, follow.y.value, time * 20, 30 * Math.max(0, follow.scale.value)));
      }
      return !settled || state.morphing.size > 0;
    },
    { playing: playing && speed > 0, motion },
  );

  const toViewBox = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    // `slice` scales by height here (the viewBox matches the box's aspect ratio).
    return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * HEIGHT };
  };

  return (
    <div
      ref={ref}
      data-slot="goo-blobs"
      className={cn("relative isolate overflow-hidden", className)}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (!interactive) return;
        const scheme = resolveScheme(ref.current, motion);
        live.current.spatial = getSpring(scheme === "none" ? "expressive" : scheme, "spatial", "slow", ref.current);
        const at = toViewBox(event);
        Object.assign(live.current.follow, { x: { value: at.x, velocity: 0 }, y: { value: at.y, velocity: 0 } });
        live.current.pointer = at;
        wake();
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!interactive) return;
        live.current.pointer = toViewBox(event);
        wake();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        live.current.pointer = null;
        wake();
      }}
      {...props}
    >
      <svg
        aria-hidden
        viewBox={`0 0 ${width.toFixed(2)} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid slice"
        className="pointer-events-none absolute inset-0 -z-10 size-full"
      >
        <defs>
          <GooFilter id={id} strength={blur} crisp units={{ width, height: HEIGHT }} />
        </defs>
        {background && <rect width={width} height={HEIGHT} style={{ fill: shaderColor(background) }} />}
        <g filter={`url(#${id})`}>
          {blobs.map((blob, i) => {
            const at = place(blob, 0, width);
            return (
              <path
                key={i}
                ref={(node) => {
                  pathRefs.current[i] = node;
                }}
                d={shapePaths[blob.shape]}
                transform={transform(at.x, at.y, at.angle, blob.size)}
                style={{ fill: shaderColor(blob.color) }}
              />
            );
          })}
          {interactive && (
            <path ref={pointerRef} d={shapePaths["soft-burst"]} transform={transform(0, 0, 0, 0)} style={{ fill: shaderColor(colors[0] ?? "primary") }} />
          )}
        </g>
      </svg>
      {children}
    </div>
  );
}
