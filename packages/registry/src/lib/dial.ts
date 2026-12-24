"use client";

import * as React from "react";
import { type SpringSpeed, getSpring } from "@/registry/tokens/motion";
import { type Spring, type SpringState, springSettled, stepSpring } from "@/registry/lib/spring";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";

/*
 * What the time and date pickers are made of: soft shapes drawn from a few
 * numbers, and the spring loop that moves them.
 */

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
export const mod = (value: number, size: number) => ((value % size) + size) % size;
/** The short way around a circle of `size`, e.g. -20° instead of 340°. */
export const shortest = (difference: number, size: number) => size / 2 - mod(size / 2 - difference, size);
export const smooth = (t: number) => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1));

/* ---------------------------------------------------------------- motion -- */

export interface Aim {
  to: number;
  /** Where to start when mounting, if not already there. */
  from?: number;
  /** For things that go around: the spring takes the short way. */
  period?: number;
  speed?: SpringSpeed;
}

/** Follow several targets at once, each on its own spring of the motion scheme, keeping speed when a target moves. */
export function useSprings<Name extends string>(ref: React.RefObject<Element | null>, aims: Record<Name, Aim>, motion?: MotionProp) {
  const names = Object.keys(aims) as Name[];
  const reducedMotion = useReducedMotion();
  const live = React.useRef<Record<Name, SpringState & { goal: number }>>(null);
  const time = React.useRef(0);
  const [pose, setPose] = React.useState(() => Object.fromEntries(names.map((name) => [name, aims[name].from ?? aims[name].to])) as Record<Name, number>);

  React.useEffect(() => {
    const state = (live.current ??= Object.fromEntries(
      names.map((name) => [name, { value: pose[name], velocity: 0, goal: pose[name] }]),
    ) as Record<Name, SpringState & { goal: number }>);
    for (const name of names) {
      const { to, period } = aims[name];
      state[name].goal += period ? shortest(to - state[name].goal, period) : to - state[name].goal;
    }

    const scheme = resolveScheme(ref.current, motion);
    const settled = () => names.every((name) => springSettled(state[name], state[name].goal, (aims[name].period ?? 20) / 20));
    const draw = () => setPose(Object.fromEntries(names.map((name) => [name, state[name].value])) as Record<Name, number>);
    const rest = () => {
      for (const name of names) Object.assign(state[name], { value: state[name].goal, velocity: 0 });
      time.current = 0;
      draw();
    };
    if (reducedMotion || scheme === "none" || settled()) {
      rest();
      return;
    }

    const springs = Object.fromEntries(names.map((name) => [name, getSpring(scheme, "spatial", aims[name].speed, ref.current)])) as Record<Name, Spring>;
    let frame = 0;
    const tick = (now: number) => {
      // `time` outlives the effect, so a drag that keeps moving the target doesn't drop frames.
      const dt = clamp((now - (time.current || now)) / 1000, 0, 0.064);
      time.current = now;
      for (const name of names) stepSpring(state[name], state[name].goal, springs[name], dt);
      if (settled()) return rest();
      draw();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the targets are the dependency, not the object they come in
  }, [names.map((name) => aims[name].to).join(), motion, reducedMotion]);

  return pose;
}

/* -------------------------------------------------------------- geometry -- */

/* Lengths are in units of the 280-wide viewBox: pixels at the default size. */
export const VIEW = 280;
export const CENTER = VIEW / 2;
const FACE = 130;
/** Where the numbers sit, and the handle with them. */
export const RING = 103;

export type Point = readonly [number, number];

// Rounded, so server and browser print the same path.
export const n = (value: number) => Math.round(value * 100) / 100;
export const RAD = Math.PI / 180;
/** A point `radius` from the center; 0° is straight up, clockwise. */
export const at = (angle: number, radius: number): Point => [CENTER + radius * Math.sin(angle * RAD), CENTER - radius * Math.cos(angle * RAD)];
const outline = (points: Point[]) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

/** How far a face with this many lobes waves in and out. Fewer lobes go deeper. */
const lobeDepth = (lobes: number) => (lobes < 2 ? 0 : clamp(54 / lobes, 1.4, 8));

interface FaceOptions {
  /** Swells toward `angle` by this much. */
  bulge?: number;
  angle?: number;
  /** 0 is round, 1 a page: a square with soft corners, a little larger than the view. */
  page?: number;
}

/** How round a page's corners are. */
const CORNER = 44;

/** The face: one lobe per choice. Several counts blend by weight, for the way from one to the next. */
export function facePath(lobes: ReadonlyArray<readonly [count: number, weight: number]>, { bulge = 0, angle = 0, page = 0 }: FaceOptions = {}) {
  const steps = 480;
  const half = FACE + (CENTER + 8 - FACE) * page;
  // A square whose corners are so round that it's a circle, until it unfolds.
  const corner = half + (CORNER - half) * clamp(page, 0, 1);
  const [side, arc] = [half - corner, (corner * Math.PI) / 2];
  const quarter = 2 * side + arc;
  return outline(
    Array.from({ length: steps }, (_, i) => {
      // Evenly along the edge from the top, a quarter turn at a time.
      const [turn, along] = [Math.floor((i / steps) * 4), (((i / steps) * 4) % 1) * quarter];
      const bend = clamp((along - side) / corner, 0, Math.PI / 2);
      const wave = lobes.reduce((sum, [count, weight]) => sum + (weight ? lobeDepth(count) * weight * Math.cos((count * i * 2 * Math.PI) / steps) : 0), 0);
      const facing = (bend + (turn * Math.PI) / 2) / RAD;
      const out = corner + wave + bulge * Math.exp(-((shortest(facing - angle, 360) / 20) ** 2));
      // Built for the top right, then turned.
      const [x, y] = [Math.min(along, side) + out * Math.sin(bend), -Math.max(side - Math.max(0, along - side - arc), 0) - out * Math.cos(bend)];
      const [cos, sin] = [Math.cos((turn * Math.PI) / 2), Math.sin((turn * Math.PI) / 2)];
      return [CENTER + x * cos - y * sin, CENTER + x * sin + y * cos];
    }),
  );
}

/** How deep a shape's outline waves with 1 to 12 sides: a circle, an oval, a triangle… a cookie. */
const sideDepth = [0, 0.1, 0.11, 0.085, 0.07, 0.06, 0.055, 0.052, 0.05, 0.048, 0.046, 0.045];

/** A blob with 1 to 12 sides, like the hour or month it stands for. In between, it changes shape. */
export function sidesPath(
  [x, y]: Point,
  radius: number,
  sides: number,
  /** `soften` rounds the sides off, `stretch` pulls it along the way it points. */
  { angle = 0, soften = 0, stretch = 0 }: { angle?: number; soften?: number; stretch?: number } = {},
) {
  const steps = 96;
  const low = Math.floor(sides);
  // Hold each shape for most of the way, then change quickly.
  const blend = smooth((sides - low - 0.25) / 0.5);
  const shapes = [
    [mod(low - 1, 12), 1 - blend],
    [mod(low, 12), blend],
  ] as const;
  const along = 1 + stretch;
  const [cos, sin] = [Math.cos(angle * RAD), Math.sin(angle * RAD)];
  return outline(
    Array.from({ length: steps }, (_, i) => {
      const a = (i / steps) * 2 * Math.PI;
      const wave = shapes.reduce((sum, [index, amount]) => sum + sideDepth[index]! * amount * Math.cos((index + 1) * a), 0);
      const r = radius * (1 + wave * (1 - soften));
      // Built pointing up, then turned to face outward.
      const [px, py] = [r * Math.sin(a) * along, (-r * Math.cos(a)) / along];
      return [x + px * cos - py * sin, y + px * sin + py * cos];
    }),
  );
}

/** A hand, from `start` out to its tip. The tail lags behind the tip, so it bends, and it flares into the handle. */
export function handPath(tip: number, tail: number, start: number, length: number, thickness: number, handle: number) {
  const [from, to] = [at(tail, start), at(tip, length)];
  const bend = at(tail + (tip - tail) * 0.2, start + (length - start) * 0.6);
  const steps = 18;
  const edges: [Point[], Point[]] = [[], []];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = [0, 1].map((axis) => (1 - t) ** 2 * from[axis]! + 2 * t * (1 - t) * bend[axis]! + t ** 2 * to[axis]!) as [number, number];
    const [dx, dy] = [0, 1].map((axis) => (1 - t) * (bend[axis]! - from[axis]!) + t * (to[axis]! - bend[axis]!)) as [number, number];
    const size = Math.hypot(dx, dy) || 1;
    const gap = (1 - t) * (length - start) - handle;
    const width = thickness + (handle - thickness) * 0.35 * clamp(1 - gap / 16, 0, 1) ** 2;
    edges[0].push([x - (dy / size) * width, y + (dx / size) * width]);
    edges[1].unshift([x + (dy / size) * width, y - (dx / size) * width]);
  }
  return outline([...edges[0], ...edges[1]]);
}

/** Eight rays that shrink into a plain disc. */
export function sunPath(radius: number, rays: number, turn: number) {
  const steps = 96;
  return outline(
    Array.from({ length: steps }, (_, i) => {
      const a = (i / steps) * 360;
      return at(a + turn, radius * (1 + 0.13 * rays * Math.cos(8 * a * RAD)));
    }),
  );
}

export const color = (role: string) => `var(--ex-color-${role})`;
export const mix = (from: string, to: string, amount: number) => `color-mix(in oklab, ${color(from)}, ${color(to)} ${n(clamp(amount, 0, 1) * 100)}%)`;
