"use client";

import * as React from "react";
import { type SceneryProps, useScenery } from "@/registry/lib/scenery";
import { type ShaderColor, seededRandom, shaderColor, useElementSize } from "@/registry/lib/shader";

export interface DitherProps extends SceneryProps {
  /** What the pixels draw: ridges of light, drifting clouds, or a ringed planet. */
  pattern?: "dunes" | "clouds" | "planet";
  /** The only colors used, from the background to the brightest light: theme roles or CSS colors. Two make a 1-bit picture. */
  colors?: ShaderColor[];
  /** Width of one pixel, 2 to 24 CSS pixels. Grows on very large screens to keep the animation light. */
  pixel?: number;
  /** Side of the dither matrix. 2 makes bold checks, 8 the smoothest blends. */
  matrix?: 2 | 4 | 8;
  /** Size of the shapes, 0.5 (small and busy) to 2 (broad and calm). */
  scale?: number;
  /** How far the light reaches up the colors, 0 to 2. Lower leaves more background for text. */
  intensity?: number;
  /** Where the planet sits. */
  align?: "left" | "center" | "right";
}

/** Lengths are in units of the shorter side, so shapes keep their size in portrait and landscape. */
interface View {
  time: number;
  width: number;
  height: number;
  /** Pixels per unit of length. */
  unit: number;
  scale: number;
  align: "left" | "center" | "right";
  pointer: { x: number; y: number; weight: number };
}

/** Set up a frame, then return the light at a point: 0 is the background, 1 the brightest color. */
type Scene = (view: View) => (x: number, y: number) => number;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Seeded 2D value noise, 0 to 1. */
function createNoise(seed: number) {
  const random = seededRandom(seed * 7919 + 5);
  const lattice = Float32Array.from({ length: 4096 }, () => random());
  return (x: number, y: number) => {
    const column = Math.floor(x);
    const row = Math.floor(y);
    const u = smoothstep(0, 1, x - column);
    const v = smoothstep(0, 1, y - row);
    const at = (i: number, j: number) => lattice[((row + j) & 63) * 64 + ((column + i) & 63)]!;
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u;
    return top + (at(0, 1) + (at(1, 1) - at(0, 1)) * u - top) * v;
  };
}

/** How near a point is to the pointer, 0 to 1. */
const nearness = ({ pointer }: View, x: number, y: number, radius: number) =>
  pointer.weight && pointer.weight * Math.exp(-((x - pointer.x) ** 2 + (y - pointer.y) ** 2) / (2 * radius * radius));

/** Ridge behind ridge: each is lit along its crest and falls into shadow before the next begins. */
function dunes(seed: number): Scene {
  const random = seededRandom(seed * 131 + 17);
  const [a, b, c, d] = Array.from({ length: 4 }, () => random() * Math.PI * 2) as [number, number, number, number];
  return (view) => (px, py) => {
    const { time, scale } = view;
    const x = (px - view.width / 2) / scale;
    const y = (py - view.height / 2) / scale;
    const bend = 0.48 * Math.sin(x * 1.45 + time * 0.13 + a) + 0.23 * Math.sin(x * 2.7 - time * 0.17 + y * 1.6 + b) + 0.08 * Math.sin(x * 6.1 + y * 2.2 + time * 0.23 + c);
    const depth = y * 2.15 + bend - time * 0.035 + 40 + 0.46 * nearness(view, px, py, 0.2);
    const ridge = Math.floor(depth);
    const down = depth - ridge;
    const sun = 0.62 + 0.38 * Math.sin(x * 1.35 + ridge * 2.4 + time * 0.11 + d);
    return (1 - down) ** 1.7 * (0.35 + 0.8 * sun) * smoothstep(0, 0.035, down);
  };
}

/** Billows that fold over themselves, brighter around the pointer. */
function clouds(seed: number): Scene {
  const noise = createNoise(seed);
  return (view) => (px, py) => {
    const drift = view.time * 0.045;
    const x = (px - view.width / 2) / view.scale + 8;
    const y = (py - view.height / 2) / view.scale + 8;
    const q = noise(x * 1.4 + drift, y * 1.7 + 9);
    const r = noise(x * 1.4 - 4 + q, y * 1.7 - drift * 0.6);
    let light = 0;
    for (let octave = 0, size = 1.7, share = 0.54; octave < 4; octave++, size *= 2.03, share /= 2) {
      light += share * noise(x * size + r * 1.7 + drift * (1 + octave * 0.5), y * size * 1.25 + q * 1.3 - drift * octave * 0.2 + octave * 17);
    }
    return smoothstep(0.3, 0.86, light) + 0.34 * nearness(view, px, py, 0.17);
  };
}

/** The plane of the planet's rings, seen a little from above. */
const RING = { x: 0.302, y: -0.924, z: 0.234, inner: 1.32, outer: 2.12 };

/** A banded planet and its rings. Each throws its shadow on the other, and the pointer is the sun. */
function planet(seed: number): Scene {
  const noise = createNoise(seed);
  const random = seededRandom(seed * 53 + 3);
  const stars = Array.from({ length: 90 }, () => ({ x: random(), y: random(), light: 0.25 + random() ** 3 * 0.75, phase: random() * 7 }));
  /** How solid the rings are `radius` from the center, with a dark gap toward the outside. */
  const rings = (radius: number) => {
    if (radius <= RING.inner || radius >= RING.outer) return 0;
    const across = (radius - RING.inner) / (RING.outer - RING.inner);
    if (Math.abs(across - 0.62) < 0.045) return 0;
    return (0.5 + 0.5 * noise(across * 13, 3.3)) * smoothstep(0, 0.08, across) * smoothstep(1, 0.86, across);
  };
  return ({ time, width, height, unit, scale, align, pointer }) => {
    const radius = Math.min(0.32, width * 0.23) * scale;
    const cx = width * { left: 0.3, center: 0.5, right: 0.7 }[align];
    const cy = height / 2;
    let lx = Math.cos(time * 0.11 - 0.7);
    let ly = -0.62;
    lx += ((pointer.x - cx) / radius - lx) * pointer.weight;
    ly += ((pointer.y - cy) / radius - ly) * pointer.weight;
    const length = Math.hypot(lx, ly, 0.4);
    lx /= length;
    ly /= length;
    const lz = 0.4 / length;
    const slope = RING.x * lx + RING.y * ly + RING.z * lz;
    const cell = (x: number, y: number) => Math.floor(y * unit) * 65_536 + Math.floor(x * unit);
    const sky = new Map(stars.map((star) => [cell(star.x * width, star.y * height), star.light * (0.75 + 0.25 * Math.sin(time * 1.3 + star.phase))]));

    return (px, py) => {
      const x = (px - cx) / radius;
      const y = (py - cy) / radius;
      const flat = x * x + y * y;

      // Where this line of sight meets the plane of the rings.
      const z = -(RING.x * x + RING.y * y) / RING.z;
      const solid = flat < 1 && z < 0 ? 0 : rings(Math.sqrt(flat + z * z));
      if (solid) {
        const along = x * lx + y * ly + z * lz;
        const shaded = along < 0 && flat + z * z - along * along < 1;
        return solid * (shaded ? 0.06 : 0.86);
      }

      if (flat < 1) {
        const depth = Math.sqrt(1 - flat);
        const facing = x * lx + y * ly + depth * lz;
        const latitude = RING.x * x + RING.y * y + RING.z * depth;
        const swirl = noise((x * 0.95 + y * 0.31) * 2.2 + time * 0.06 + 20, latitude * 4 + 20) - 0.5;
        const band = noise(3.7, latitude * 9 + swirl * 1.5 + 20) - 0.5;
        const reach = -latitude / slope;
        const under = reach > 0 ? rings(Math.hypot(x + reach * lx, y + reach * ly, depth + reach * lz)) : 0;
        return smoothstep(-0.1, 1.05, facing) * (0.96 + band * 0.75) * (1 - 0.7 * under);
      }

      const away = Math.sqrt(flat);
      const glow = 0.3 * Math.exp((1 - away) * 3.2) * smoothstep(-0.2, 1, (x * lx + y * ly) / away);
      return Math.max(glow, sky.get(cell(px, py)) ?? 0);
    };
  };
}

const scenes = { dunes, clouds, planet };

/** An ordered (Bayer) matrix: the light each pixel of a tile needs before it turns on. */
function thresholds(size: number): number[] {
  let matrix = [0];
  for (let side = 1; side < size; side *= 2) {
    matrix = Array.from({ length: side * side * 4 }, (_, i) => {
      const x = i % (side * 2);
      const y = Math.floor(i / (side * 2));
      const quarter = y < side ? (x < side ? 0 : 2) : x < side ? 3 : 1;
      return matrix[(y % side) * side + (x % side)]! * 4 + quarter;
    });
  }
  return matrix.map((step) => (step + 0.5) / (size * size));
}

interface Grid {
  columns: number;
  rows: number;
  /** Pixels along the shorter side. */
  unit: number;
}

interface Pulse {
  x: number;
  y: number;
  age: number;
}

/** Paths for each color above the background, in bands from the top. Each also covers the brighter colors, which keeps the runs of pixels long. */
function plot({ columns, rows, unit }: Grid, light: (x: number, y: number) => number, matrix: number, steps: number, pulses: Pulse[] = []): string[][] {
  const needs = thresholds(matrix);
  const tones = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x = (column + 0.5) / unit;
      const y = (row + 0.5) / unit;
      let value = light(x, y);
      for (const pulse of pulses) {
        const off = (Math.hypot(x - pulse.x, y - pulse.y) - pulse.age * 0.85) / 0.05;
        if (Math.abs(off) < 3) value += 0.5 * Math.exp(-off * off) * (1 - pulse.age / LIFE);
      }
      value = Math.min(1, Math.max(0, value)) * steps;
      const tone = Math.floor(value);
      tones[row * columns + column] = tone + (value - tone > needs[(row % matrix) * matrix + (column % matrix)]! ? 1 : 0);
    }
  }
  return Array.from({ length: steps }, (_, step) => {
    const bands = Array.from({ length: Math.ceil(rows / BAND) }, () => "");
    for (let row = 0; row < rows; row++) {
      let d = "";
      let start = -1;
      for (let column = 0; column <= columns; column++) {
        const on = column < columns && tones[row * columns + column]! > step;
        if (on && start < 0) start = column;
        else if (!on && start >= 0) {
          d += `M${start} ${row}h${column - start}v1h${start - column}`;
          start = -1;
        }
      }
      bands[Math.floor(row / BAND)] += d;
    }
    return bands;
  });
}

/** Seconds a pulse takes to fade. */
const LIFE = 1.5;
/** Rows in one path. Browsers paint a page in tiles, and short paths let each tile skip the rest. */
const BAND = 8;
const MAX_PIXELS = 45_000;
const STILL: View["pointer"] = { x: 0, y: 0, weight: 0 };
/** Until the element is measured, and on the server. */
const DRAFT: Grid = { columns: 96, rows: 60, unit: 60 };

/*
 * A moving picture in a handful of colors, blended the way old screens did it:
 * by mixing pixels in an ordered pattern. The pointer shapes the light, and a
 * press sends a ring through the pixels.
 *   <Dither interactive colors={["#1a0f2e", "#6b2d7b", "#f2545b", "#ffb56b", "#fff1c9"]} className="p-12">
 *     <h1 className="text-display-large text-white">Hello</h1>
 *   </Dither>
 */
export function Dither({
  pattern = "dunes", colors = ["surface-container-low", "primary-container", "primary"], pixel = 6, matrix = 4,
  scale = 1, intensity = 1, align = "center", children, onPointerDown, ...props
}: DitherProps) {
  const layer = React.useRef<SVGGElement>(null);
  const pulses = React.useRef<Pulse[]>([]);
  const last = React.useRef({ time: 0, pointer: STILL });
  const steps = Math.max(0, colors.length - 1);

  const { root, seed } = useScenery("dither", {
    ...props,
    onPointerDown(event) {
      onPointerDown?.(event);
      const box = event.currentTarget.getBoundingClientRect();
      const unit = Math.min(box.width, box.height);
      if (!props.interactive || props.playing === false || !unit) return;
      pulses.current = [...pulses.current.slice(-3), { x: (event.clientX - box.left) / unit, y: (event.clientY - box.top) / unit, age: 0 }];
    },
  }, (frame) => {
    // The scene hook measures in 600ths of the height.
    const height = grid.rows / grid.unit / 600;
    last.current = { time: frame.time, pointer: { x: frame.x * height, y: frame.y * height, weight: frame.weight } };
    for (const pulse of pulses.current) pulse.age += frame.delta;
    pulses.current = pulses.current.filter((pulse) => pulse.age < LIFE);
    draw(last.current.time, last.current.pointer, pulses.current);
    return pulses.current.length > 0;
  }, 12, 24);

  const size = useElementSize(root.ref);
  const cell = size ? Math.max(2, Math.min(24, Math.round(pixel)), Math.ceil(Math.sqrt((size.width * size.height) / MAX_PIXELS))) : 0;
  const grid = React.useMemo<Grid>(
    () => (size ? { columns: Math.ceil(size.width / cell), rows: Math.ceil(size.height / cell), unit: Math.min(size.width, size.height) / cell } : DRAFT),
    [size, cell],
  );
  const scene = React.useMemo(() => scenes[pattern](seed), [pattern, seed]);

  const picture = React.useCallback((area: Grid, time: number, pointer: View["pointer"], rings?: Pulse[]) => {
    const light = scene({ time, pointer, align, scale: Math.max(0.1, scale), width: area.columns / area.unit, height: area.rows / area.unit, unit: area.unit });
    return plot(area, (x, y) => light(x, y) * intensity, matrix, steps, rings);
  }, [scene, align, scale, intensity, matrix, steps]);

  const draw = React.useCallback((time: number, pointer: View["pointer"], rings?: Pulse[]) => {
    picture(grid, time, pointer, rings).forEach((bands, i) => bands.forEach((d, j) => layer.current?.children[i]?.children[j]?.setAttribute("d", d)));
  }, [picture, grid]);

  // The server's picture stays in the markup, and frames are written straight to the paths.
  const [draft] = React.useState(() => picture(DRAFT, 0, STILL));
  React.useLayoutEffect(() => {
    draw(last.current.time, last.current.pointer);
  }, [draw]);

  return (
    <div {...root}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" style={{ background: colors[0] && shaderColor(colors[0]) }}>
        <svg
          aria-hidden viewBox={`0 0 ${grid.columns} ${grid.rows}`} preserveAspectRatio="xMidYMid slice" shapeRendering="crispEdges"
          className={size ? "block" : "block size-full"} style={size ? { width: grid.columns * cell, height: grid.rows * cell } : undefined}
        >
          <g ref={layer}>
            {colors.slice(1).map((color, i) => (
              <g key={i} style={{ fill: shaderColor(color) }}>
                {Array.from({ length: Math.ceil(grid.rows / BAND) }, (_, j) => <path key={j} d={draft[i]?.[j]} />)}
              </g>
            ))}
          </g>
        </svg>
      </div>
      {children}
    </div>
  );
}
