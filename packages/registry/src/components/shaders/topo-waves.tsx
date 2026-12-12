"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { type ShaderColor, seededRandom, shaderColor, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface TopoWavesProps extends React.ComponentProps<"div"> {
  /** `"terrain"` stacks filled elevation bands like a paper relief map; `"lines"` draws the contour lines only. `"ribbons"` is the earlier name for `"terrain"`. */
  variant?: "terrain" | "lines" | "ribbons";
  /** The elevation ramp, from low ground to the peaks: theme roles or CSS colors. Defaults to tones of `primary` that suit the variant. */
  colors?: ShaderColor[];
  /** Ground color under the lowest contour. */
  background?: ShaderColor;
  /** Number of contour levels (4 to 28). */
  lines?: number;
  /** Relief, 0.2 to 2: steeper terrain packs the contours closer together. */
  amplitude?: number;
  /** Size of the hills, 0.5 (small and busy) to 2 (broad and calm). */
  scale?: number;
  /** Film grain overlay, 0 to 1. */
  grain?: number;
  /** How fast the terrain shifts; 0 holds still. */
  speed?: number;
  /** Deterministic terrain seed. */
  seed?: number;
  /** Raise a hill under the pointer, ringed by its own contours. */
  interactive?: boolean;
  /** Pause without unmounting. */
  playing?: boolean;
  motion?: MotionProp;
}

type Noise3 = (x: number, y: number, z: number) => number;

/** Seeded 3D gradient noise (improved Perlin), roughly -1 to 1. */
function createNoise(seed: number): Noise3 {
  const random = seededRandom(seed * 7919 + 101);
  const base = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [base[i], base[j]] = [base[j]!, base[i]!];
  }
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = base[i & 255]!;
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const lerp = (t: number, a: number, b: number) => a + t * (b - a);
  const grad = (hash: number, x: number, y: number, z: number) => {
    const h = hash & 15;
    const u = h < 8 ? x : y;
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  };
  return (x, y, z) => {
    const fx = Math.floor(x);
    const fy = Math.floor(y);
    const fz = Math.floor(z);
    const X = fx & 255;
    const Y = fy & 255;
    const Z = fz & 255;
    x -= fx;
    y -= fy;
    z -= fz;
    const u = fade(x);
    const v = fade(y);
    const w = fade(z);
    const A = perm[X]! + Y;
    const AA = perm[A]! + Z;
    const AB = perm[A + 1]! + Z;
    const B = perm[X + 1]! + Y;
    const BA = perm[B]! + Z;
    const BB = perm[B + 1]! + Z;
    return lerp(
      w,
      lerp(v, lerp(u, grad(perm[AA]!, x, y, z), grad(perm[BA]!, x - 1, y, z)), lerp(u, grad(perm[AB]!, x, y - 1, z), grad(perm[BB]!, x - 1, y - 1, z))),
      lerp(
        v,
        lerp(u, grad(perm[AA + 1]!, x, y, z - 1), grad(perm[BA + 1]!, x - 1, y, z - 1)),
        lerp(u, grad(perm[AB + 1]!, x, y - 1, z - 1), grad(perm[BB + 1]!, x - 1, y - 1, z - 1)),
      ),
    );
  };
}

/**
 * The height field, sampled on a grid one cell larger than the frame on every
 * side, then ringed with a floor far below every contour so each contour
 * closes into a loop just outside the frame.
 */
interface Grid {
  cols: number;
  rows: number;
  xs: Float32Array;
  ys: Float32Array;
  values: Float32Array;
  // Marching-squares scratch, reused every frame.
  ex: Float32Array;
  ey: Float32Array;
  n1: Int32Array;
  n2: Int32Array;
  seen: Int32Array;
  done: Int32Array;
  touched: Int32Array;
  pass: number;
}

const FLOOR = -1000;

function createGrid(width: number, height: number): Grid {
  const cell = Math.max(12, Math.min(22, Math.round(Math.min(width, height) / 30)));
  const nx = Math.max(4, Math.ceil(width / cell) + 1);
  const ny = Math.max(4, Math.ceil(height / cell) + 1);
  const cx = width / (nx - 1);
  const cy = height / (ny - 1);
  // Interior points span one cell past each edge; the outermost ring is the floor.
  const cols = nx + 4;
  const rows = ny + 4;
  const xs = new Float32Array(cols);
  const ys = new Float32Array(rows);
  for (let i = 0; i < cols; i++) xs[i] = (i - 2) * cx;
  for (let j = 0; j < rows; j++) ys[j] = (j - 2) * cy;
  const edges = cols * rows * 2;
  return {
    cols,
    rows,
    xs,
    ys,
    values: new Float32Array(cols * rows),
    ex: new Float32Array(edges),
    ey: new Float32Array(edges),
    n1: new Int32Array(edges),
    n2: new Int32Array(edges),
    seen: new Int32Array(edges),
    done: new Int32Array(edges),
    touched: new Int32Array(edges),
    pass: 0,
  };
}

interface FieldInput {
  noise: Noise3;
  width: number;
  height: number;
  time: number;
  amplitude: number;
  scale: number;
  pointer: { x: number; y: number; weight: number };
}

function sampleField(grid: Grid, { noise, width, height, time, amplitude, scale, pointer }: FieldInput) {
  const { cols, rows, xs, ys, values } = grid;
  const unit = Math.max(120, Math.min(width, height) * 0.62 * scale);
  const relief = 1.15 * amplitude;
  const radius = Math.max(70, Math.min(width, height) * 0.15);
  const inv = 1 / (2 * radius * radius);
  const t = time;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const index = j * cols + i;
      if (i === 0 || j === 0 || i === cols - 1 || j === rows - 1) {
        values[index] = FLOOR;
        continue;
      }
      const x = xs[i]! / unit;
      const y = ys[j]! / unit;
      // A slow domain warp keeps the hills flowing instead of sliding.
      const warp = noise(x * 0.55 + 3.1, y * 0.55 - 1.7, t * 0.035) * 0.9;
      const n = noise(x + warp + t * 0.02, y - warp * 0.6, t * 0.06) * 0.72 + noise(x * 2.05 - 4.2, y * 2.05 + 2.9, t * 0.09 + 5) * 0.28;
      let value = 0.5 + n * relief;
      if (pointer.weight > 0.002) {
        const dx = xs[i]! - pointer.x;
        const dy = ys[j]! - pointer.y;
        value += 0.34 * pointer.weight * Math.exp(-(dx * dx + dy * dy) * inv);
      }
      values[index] = value;
    }
  }
}

/** Contours at `level` as closed loops of points, flattened `[x0, y0, x1, y1, …]`. */
function traceLevel(grid: Grid, level: number): Float32Array[] {
  const { cols, rows, xs, ys, values, ex, ey, n1, n2, seen, done, touched } = grid;
  const pass = ++grid.pass;
  let count = 0;

  const point = (edge: number) => {
    if (seen[edge] === pass) return;
    const cell = edge >> 1;
    const i = cell % cols;
    const j = (cell / cols) | 0;
    const a = values[cell]!;
    if (edge & 1) {
      const b = values[cell + cols]!;
      const t = (level - a) / (b - a);
      ex[edge] = xs[i]!;
      ey[edge] = ys[j]! + t * (ys[j + 1]! - ys[j]!);
    } else {
      const b = values[cell + 1]!;
      const t = (level - a) / (b - a);
      ex[edge] = xs[i]! + t * (xs[i + 1]! - xs[i]!);
      ey[edge] = ys[j]!;
    }
    seen[edge] = pass;
    n1[edge] = -1;
    n2[edge] = -1;
    touched[count++] = edge;
  };
  const link = (a: number, b: number) => {
    point(a);
    point(b);
    if (n1[a] === -1) n1[a] = b;
    else n2[a] = b;
    if (n1[b] === -1) n1[b] = a;
    else n2[b] = a;
  };

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const c = j * cols + i;
      const tl = values[c]! > level;
      const tr = values[c + 1]! > level;
      const br = values[c + cols + 1]! > level;
      const bl = values[c + cols]! > level;
      const index = (tl ? 8 : 0) | (tr ? 4 : 0) | (br ? 2 : 0) | (bl ? 1 : 0);
      if (index === 0 || index === 15) continue;
      const top = c * 2;
      const left = c * 2 + 1;
      const bottom = (c + cols) * 2;
      const right = (c + 1) * 2 + 1;
      switch (index) {
        case 1:
        case 14:
          link(left, bottom);
          break;
        case 2:
        case 13:
          link(bottom, right);
          break;
        case 3:
        case 12:
          link(left, right);
          break;
        case 4:
        case 11:
          link(top, right);
          break;
        case 6:
        case 9:
          link(top, bottom);
          break;
        case 7:
        case 8:
          link(left, top);
          break;
        case 5:
        case 10: {
          // Saddle: the center decides which corners join.
          const center = (values[c]! + values[c + 1]! + values[c + cols]! + values[c + cols + 1]!) / 4 > level;
          if ((index === 5) === center) {
            link(left, top);
            link(bottom, right);
          } else {
            link(top, right);
            link(left, bottom);
          }
          break;
        }
      }
    }
  }

  const loops: Float32Array[] = [];
  const points: number[] = [];
  for (let k = 0; k < count; k++) {
    const start = touched[k]!;
    if (done[start] === pass) continue;
    points.length = 0;
    let previous = -1;
    let current = start;
    while (current !== -1 && done[current] !== pass) {
      done[current] = pass;
      points.push(ex[current]!, ey[current]!);
      const next = n1[current] !== previous ? n1[current]! : n2[current]!;
      previous = current;
      current = next;
    }
    if (points.length >= 6) loops.push(Float32Array.from(points));
  }
  return loops;
}

/** Smooth closed curves through each loop, through the midpoints of its sides. */
function loopsToPath(loops: Float32Array[]): string {
  let d = "";
  for (const loop of loops) {
    const n = loop.length / 2;
    // Drop points closer than a pixel to the last kept one.
    const kept: number[] = [loop[0]!, loop[1]!];
    for (let p = 1; p < n; p++) {
      const x = loop[p * 2]!;
      const y = loop[p * 2 + 1]!;
      const lx = kept[kept.length - 2]!;
      const ly = kept[kept.length - 1]!;
      if (Math.abs(x - lx) + Math.abs(y - ly) > 1.5) kept.push(x, y);
    }
    const m = kept.length / 2;
    if (m < 4) continue;
    const mid = (a: number, b: number) => ((kept[(a % m) * 2 + b]! + kept[((a + 1) % m) * 2 + b]!) / 2).toFixed(1);
    d += `M${mid(m - 1, 0)} ${mid(m - 1, 1)}`;
    for (let p = 0; p < m; p++) d += `Q${kept[p * 2]!.toFixed(1)} ${kept[p * 2 + 1]!.toFixed(1)} ${mid(p, 0)} ${mid(p, 1)}`;
    d += "Z";
  }
  return d;
}

/** A color part way along the ramp, mixed in oklab. */
function rampColor(colors: string[], u: number): string {
  if (colors.length === 1) return colors[0]!;
  const x = Math.min(1, Math.max(0, u)) * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(x));
  const t = x - i;
  if (t < 0.005) return colors[i]!;
  if (t > 0.995) return colors[i + 1]!;
  return `color-mix(in oklab, ${colors[i]} ${((1 - t) * 100).toFixed(1)}%, ${colors[i + 1]})`;
}

function contours(grid: Grid, levels: number): string[] {
  return Array.from({ length: levels }, (_, k) => loopsToPath(traceLevel(grid, (k + 1) / (levels + 1))));
}

const TERRAIN: ShaderColor[] = ["surface-container-high", "primary-container", "primary-fixed-dim", "primary"];
const CONTOURS: ShaderColor[] = ["outline-variant", "primary"];

/*
 * A living topographic map in pure SVG: contour lines traced over a slowly
 * shifting height field, so they nest and never cross. `terrain` stacks the
 * elevation bands like cut paper; `lines` keeps just the contours, with
 * every fourth one drawn heavier like a survey map.
 *   <TopoWaves interactive className="rounded-shape-extra-large p-10">
 *     <h1 className="text-display-medium text-on-surface">Elevation</h1>
 *   </TopoWaves>
 */
export function TopoWaves({
  variant = "terrain",
  colors,
  background = "surface-container-low",
  lines = 14,
  amplitude = 1,
  scale = 1,
  grain = 0.08,
  speed = 1,
  seed = 1,
  interactive = false,
  playing = true,
  motion,
  className,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: TopoWavesProps) {
  const id = useShaderId("topo");
  const ref = React.useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const width = size?.width ?? 1000;
  const height = size?.height ?? 600;
  const filled = variant !== "lines";
  const levels = Math.max(4, Math.min(28, Math.round(lines)));
  const relief = Math.max(0.2, Math.min(2, amplitude));
  const hills = Math.max(0.5, Math.min(2, scale));

  const noise = React.useMemo(() => createNoise(seed), [seed]);
  const grid = React.useMemo(() => createGrid(width, height), [width, height]);
  const pathRefs = React.useRef<Array<SVGPathElement | null>>([]);
  const bandRefs = React.useRef<Array<SVGPathElement | null>>([]);

  const clock = React.useRef(0);
  const target = React.useRef<{ x: number; y: number } | null>(null);
  const smooth = React.useRef({ x: width / 2, y: height / 2, weight: 0 });

  const draw = React.useCallback(
    (time: number, pointer: { x: number; y: number; weight: number }) => {
      sampleField(grid, { noise, width, height, time, amplitude: relief, scale: hills, pointer });
      return contours(grid, levels);
    },
    [grid, height, hills, levels, noise, relief, width],
  );

  // The first frame renders on the server too, so the map never pops in.
  const initial = React.useMemo(() => draw(0, { x: 0, y: 0, weight: 0 }), [draw]);

  const render = React.useCallback(
    (time: number) => {
      const paths = draw(time, smooth.current);
      paths.forEach((d, k) => {
        pathRefs.current[k]?.setAttribute("d", d);
        bandRefs.current[k]?.setAttribute("d", d + (paths[k + 1] ?? ""));
      });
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
      const ease = 1 - Math.exp(-delta * 6);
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
    { playing: playing && speed > 0, motion, fps: 30 },
  );

  const ramp = (colors?.length ? colors : filled ? TERRAIN : CONTOURS).map(shaderColor);
  const ground = shaderColor(background);

  return (
    <div
      ref={ref}
      data-slot="topo-waves"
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
            {initial.map((d, k) => (
              <path
                key={k}
                id={`${id}-l${k}`}
                ref={(node) => {
                  pathRefs.current[k] = node;
                }}
                d={d}
                fillRule="evenodd"
              />
            ))}
          </defs>
          <rect width={width} height={height} style={{ fill: ground }} />
          {filled ? (
            <>
              {/*
               * Each band is only the ring between its contour and the next one up
               * (both loops in one evenodd path), so the map paints about one screen
               * of fill per frame instead of stacking every level on the last.
               */}
              {initial.map((d, k) => (
                <path
                  key={k}
                  ref={(node) => {
                    bandRefs.current[k] = node;
                  }}
                  d={d + (initial[k + 1] ?? "")}
                  fillRule="evenodd"
                  style={{ fill: rampColor(ramp, levels === 1 ? 1 : k / (levels - 1)) }}
                />
              ))}
              {/* Cut-paper edges: a shadow just below each contour and a highlight just above. */}
              <g fill="none" strokeLinejoin="round">
                {initial.map((_, k) => (
                  <use key={`s${k}`} href={`#${id}-l${k}`} transform="translate(0.9 1.6)" stroke="black" strokeOpacity={0.16} strokeWidth={2} />
                ))}
                {initial.map((_, k) => (
                  <use key={`h${k}`} href={`#${id}-l${k}`} transform="translate(-0.4 -0.6)" stroke="white" strokeOpacity={0.4} strokeWidth={1} />
                ))}
              </g>
            </>
          ) : (
            <g fill="none" strokeLinejoin="round">
              {initial.map((_, k) => {
                const u = levels === 1 ? 1 : k / (levels - 1);
                const index = k % 4 === 3;
                return (
                  <use
                    key={k}
                    href={`#${id}-l${k}`}
                    style={{ stroke: rampColor(ramp, u) }}
                    strokeWidth={index ? 1.9 : 1}
                    strokeOpacity={index ? 0.95 : 0.5 + 0.3 * u}
                  />
                );
              })}
            </g>
          )}
        </svg>
        {grain > 0 && <Grain opacity={grain} />}
      </div>
      {children}
    </div>
  );
}
