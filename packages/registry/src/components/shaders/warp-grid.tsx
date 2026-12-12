"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type ShaderColor, shaderColor, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface WarpGridProps extends React.ComponentProps<"div"> {
  /** Grid line color: theme color role or CSS color. */
  color?: ShaderColor;
  /** The sun on the horizon. */
  glow?: ShaderColor;
  /** Backdrop color behind the grid. */
  background?: ShaderColor;
  /** Grid density, 8 to 28. */
  density?: number;
  /** Horizon height, 0.2 to 0.65 of the way down. */
  horizon?: number;
  /** Height of the hills either side of the valley, 0 (a flat plane) to 2. */
  relief?: number;
  /** Film grain overlay, 0 to 1. */
  grain?: number;
  /** Flight speed; 0 holds still. */
  speed?: number;
  /** Steer the camera with the pointer. */
  interactive?: boolean;
  /** Pause without unmounting. */
  playing?: boolean;
  motion?: MotionProp;
}

interface Pointer {
  x: number;
  y: number;
  weight: number;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** One depth strip of the landscape: its surface, and the lines drawn on it. */
interface Strip {
  fill: string;
  lines: string;
  /** 0 at the camera, 1 at the far edge. */
  depth: number;
}

interface Landscape {
  /** Far to near, so nearer ground covers whatever it hides. */
  strips: Strip[];
  /** Vanishing point. */
  vx: number;
  hy: number;
}

const STRIPS = 36;

/** Append a smooth curve through flat points to `d`, starting with a move or a line. */
function curve(points: number[], d: string, move: boolean): string {
  const n = points.length / 2;
  d += `${move ? "M" : "L"}${points[0]!.toFixed(1)} ${points[1]!.toFixed(1)}`;
  for (let p = 1; p < n - 1; p++) {
    const x = points[p * 2]!;
    const y = points[p * 2 + 1]!;
    d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + points[p * 2 + 2]!) / 2).toFixed(1)} ${((y + points[p * 2 + 3]!) / 2).toFixed(1)}`;
  }
  return n > 1 ? `${d}L${points[n * 2 - 2]!.toFixed(1)} ${points[n * 2 - 1]!.toFixed(1)}` : d;
}

function reversed(points: number[]): number[] {
  const out: number[] = [];
  for (let p = points.length - 2; p >= 0; p -= 2) out.push(points[p]!, points[p + 1]!);
  return out;
}

/**
 * A landscape seen from just above the ground: a flat valley floor with hills
 * rolling either side, sliding toward the camera. Drawn as depth strips from
 * far to near, each filled with the ground color, so a hill hides what's
 * behind it instead of tangling its lines with the next one.
 */
function landscape(width: number, height: number, horizon: number, density: number, relief: number, travel: number, pointer: Pointer): Landscape {
  const hy = height * Math.min(0.65, Math.max(0.2, horizon));
  const f = Math.max(width, height) * 0.55;
  const camHeight = 1 - (pointer.y / height - 0.5) * 0.4 * pointer.weight;
  const zBottom = (f * camHeight) / (height - hy);
  const cell = (width * zBottom) / f / (density * 0.55);
  const camX = (pointer.x / width - 0.5) * cell * 6 * pointer.weight;
  // Turning toward the pointer swings the vanishing point the other way.
  const vx = width / 2 - (pointer.x / width - 0.5) * width * 0.22 * pointer.weight;
  const zNear = zBottom * 0.9;
  const span = (STRIPS - 1) * cell;

  const elevation = (x: number, zw: number) => {
    if (relief <= 0) return 0;
    const u = x / cell;
    const v = zw / cell;
    const n = 0.5 + 0.3 * Math.sin(u * 0.33 + v * 0.11 + 0.4) + 0.2 * Math.sin(v * 0.23 - u * 0.17 + 2.1);
    return relief * camHeight * 1.35 * smoothstep(1.6, 8, Math.abs(u)) * n * Math.sqrt(n);
  };
  const project = (x: number, z: number, out: number[]) => {
    const y = elevation(x, z + travel);
    out.push(vx + (f * (x - camX)) / z, hy + (f * (camHeight - y)) / z);
  };
  const half = (z: number) => ((width / 2) * z) / f + cell * 2.5;

  // World rows slide toward the camera; one extra row behind it keeps the bottom covered.
  const phase = ((travel % cell) + cell) % cell;
  const depths: number[] = [];
  for (let r = -1; r <= STRIPS; r++) {
    const z = zNear + r * cell - phase;
    if (z > zBottom * 0.3) depths.push(z);
  }
  const rows = depths.map((z) => {
    const points: number[] = [];
    const step = cell / 2;
    const h = half(z);
    for (let x = Math.floor((camX - h) / step) * step; x <= camX + h + step; x += step) project(x, z, points);
    return points;
  });

  // Ground from the farthest row back to the horizon, so nothing shows through below it.
  const farthest = rows[rows.length - 1]!;
  const left = farthest[0]!;
  const right = farthest[farthest.length - 2]!;
  const strips: Strip[] = [{ fill: `${curve(farthest, "", true)}L${right.toFixed(1)} ${hy.toFixed(1)}L${left.toFixed(1)} ${hy.toFixed(1)}Z`, lines: "", depth: 1 }];
  for (let s = depths.length - 2; s >= 0; s--) {
    const near = rows[s]!;
    const far = rows[s + 1]!;
    const zn = depths[s]!;
    const zf = depths[s + 1]!;
    const fill = `${curve(reversed(far), curve(near, "", true), false)}Z`;
    let lines = curve(far, "", true);
    const h = half(zf);
    for (let x = Math.ceil((camX - h) / cell) * cell; x <= camX + h; x += cell) {
      const a: number[] = [];
      project(x, zn, a);
      project(x, zf, a);
      lines += `M${a[0]!.toFixed(1)} ${a[1]!.toFixed(1)}L${a[2]!.toFixed(1)} ${a[3]!.toFixed(1)}`;
    }
    strips.push({ fill, lines, depth: Math.min(1, Math.max(0, (zf - zNear) / span)) });
  }
  while (strips.length < STRIPS + 2) strips.splice(1, 0, { fill: "", lines: "", depth: 1 });
  return { strips, vx, hy };
}

/** Lines thin out and fade into the distance. */
const stripWidth = (depth: number) => (1.7 - 1.1 * Math.sqrt(depth)).toFixed(2);
const stripOpacity = (depth: number) => Math.max(0.1, 1 - depth * 0.85).toFixed(3);

/*
 * A wireframe flight in pure SVG: low over a valley between rolling hills,
 * toward a sun setting into the haze on the horizon. The pointer steers.
 *   <WarpGrid interactive className="rounded-shape-extra-large p-12">
 *     <h1 className="text-display-large text-white">Horizon</h1>
 *   </WarpGrid>
 */
export function WarpGrid({
  color = "primary-fixed-dim",
  glow = "tertiary-fixed-dim",
  background = "on-primary-fixed",
  density = 16,
  horizon = 0.42,
  relief = 1,
  grain = 0.1,
  speed = 1,
  interactive = false,
  playing = true,
  motion,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: WarpGridProps) {
  const id = useShaderId("warp");
  const ref = React.useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const width = size?.width ?? 1000;
  const height = size?.height ?? 600;
  const cols = Math.max(8, Math.min(28, Math.round(density)));
  const hills = Math.max(0, Math.min(2, relief));

  const fillRefs = React.useRef<Array<SVGPathElement | null>>([]);
  const lineRefs = React.useRef<Array<SVGPathElement | null>>([]);
  const sunRef = React.useRef<SVGEllipseElement>(null);

  const clock = React.useRef(0);
  const target = React.useRef<{ x: number; y: number } | null>(null);
  const smooth = React.useRef<Pointer>({ x: width / 2, y: height / 2, weight: 0 });

  const draw = React.useCallback(
    (time: number, pointer: Pointer) => landscape(width, height, horizon, cols, hills, time * 0.9, pointer),
    [cols, height, hills, horizon, width],
  );

  const initial = React.useMemo(() => draw(0, { x: width / 2, y: height / 2, weight: 0 }), [draw, height, width]);

  const render = React.useCallback(
    (time: number) => {
      const scene = draw(time, smooth.current);
      scene.strips.forEach((strip, i) => {
        fillRefs.current[i]?.setAttribute("d", strip.fill);
        const el = lineRefs.current[i];
        if (!el) return;
        el.setAttribute("d", strip.lines);
        el.setAttribute("stroke-width", stripWidth(strip.depth));
        el.setAttribute("stroke-opacity", stripOpacity(strip.depth));
      });
      sunRef.current?.setAttribute("cx", scene.vx.toFixed(1));
    },
    [draw],
  );

  React.useLayoutEffect(() => {
    if (clock.current > 0 || smooth.current.weight > 0) render(clock.current);
  }, [render]);

  const { wake } = useShaderLoop(
    ref,
    (_, delta) => {
      if (playing) clock.current += delta * speed;
      const ease = 1 - Math.exp(-delta * 5);
      const p = smooth.current;
      const goal = interactive ? target.current : null;
      if (goal) {
        p.x += (goal.x - p.x) * (p.weight > 0.01 ? ease : 1);
        p.y += (goal.y - p.y) * (p.weight > 0.01 ? ease : 1);
      }
      p.weight += ((goal ? 1 : 0) - p.weight) * ease;
      if (p.weight < 0.002) p.weight = 0;
      render(clock.current);
      return goal ? p.weight < 0.998 || Math.abs(p.x - goal.x) + Math.abs(p.y - goal.y) > 0.5 : p.weight > 0;
    },
    { playing: playing && speed > 0, motion, fps: 45 },
  );

  const line = shaderColor(color);
  const light = shaderColor(glow);
  const ground = shaderColor(background);
  const hy = initial.hy;
  const sun = Math.min(width, height) * 0.62;
  const terrain = `color-mix(in oklab, ${ground} 93%, ${line})`;
  const haze = `color-mix(in oklab, ${ground} 72%, ${line})`;

  return (
    <div
      ref={ref}
      data-slot="warp-grid"
      className={cn("relative isolate overflow-hidden", className)}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        if (!interactive) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (!box.width || !box.height) return;
        target.current = { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * height };
        wake();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        target.current = null;
        if (interactive) wake();
      }}
      {...props}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <svg aria-hidden="true" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
          <defs>
            <linearGradient id={`${id}-sky`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={hy}>
              <stop offset="0" style={{ stopColor: ground }} />
              <stop offset="1" style={{ stopColor: `color-mix(in oklab, ${ground} 78%, ${line})` }} />
            </linearGradient>
            {/* A sun sitting on the horizon: a hot core in the glow color inside a wide halo of the line color. */}
            <radialGradient id={`${id}-sun`}>
              <stop offset="0" style={{ stopColor: `color-mix(in oklab, ${light} 50%, white)`, stopOpacity: 1 }} />
              <stop offset="0.05" style={{ stopColor: light, stopOpacity: 1 }} />
              <stop offset="0.12" style={{ stopColor: light, stopOpacity: 0.95 }} />
              <stop offset="0.15" style={{ stopColor: light, stopOpacity: 0.32 }} />
              <stop offset="0.4" style={{ stopColor: line, stopOpacity: 0.12 }} />
              <stop offset="1" style={{ stopColor: line, stopOpacity: 0 }} />
            </radialGradient>
            {/* Haze on the horizon swallows the far grid, so it fades instead of moiréing. */}
            <linearGradient id={`${id}-haze`} gradientUnits="userSpaceOnUse" x1="0" y1={hy - height * 0.1} x2="0" y2={hy + height * 0.16}>
              <stop offset="0" style={{ stopColor: haze, stopOpacity: 0 }} />
              <stop offset="0.38" style={{ stopColor: haze, stopOpacity: 0.85 }} />
              <stop offset="0.5" style={{ stopColor: haze, stopOpacity: 0.7 }} />
              <stop offset="1" style={{ stopColor: haze, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <rect width={width} height={height} style={{ fill: terrain }} />
          <rect width={width} height={hy + 1} fill={`url(#${id}-sky)`} />
          <ellipse ref={sunRef} cx={initial.vx} cy={hy} rx={sun} ry={sun} fill={`url(#${id}-sun)`} />
          <g strokeLinecap="round" strokeLinejoin="round">
            {initial.strips.map((strip, i) => (
              <g key={i}>
                <path
                  ref={(node) => {
                    fillRefs.current[i] = node;
                  }}
                  d={strip.fill}
                  style={{ fill: terrain }}
                />
                <path
                  ref={(node) => {
                    lineRefs.current[i] = node;
                  }}
                  d={strip.lines}
                  fill="none"
                  style={{ stroke: line }}
                  strokeWidth={stripWidth(strip.depth)}
                  strokeOpacity={stripOpacity(strip.depth)}
                />
              </g>
            ))}
          </g>
          <rect width={width} height={height} fill={`url(#${id}-haze)`} />
        </svg>
        {grain > 0 && <Grain opacity={grain} />}
      </div>
      {children}
    </div>
  );
}
