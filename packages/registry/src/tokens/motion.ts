/**
 * Motion tokens — the single source of truth for animation.
 *
 * Components never hardcode durations, easings or springs; they read the
 * semantic tokens below (via CSS variables emitted by `createTheme`) or call
 * the active `adapter` for imperative animations.
 *
 * Switch engines by changing the adapter import:
 *   - "@/registry/lib/adapters/css"     Web Animations + CSS transitions (no dependency)
 *   - "@/registry/lib/adapters/motion"  Motion (formerly Framer Motion)
 *   - "@/registry/lib/adapters/gsap"    GSAP
 *   - "./my-motion"             your own adapter implementing `MotionAdapter`
 *
 * The `fluid` and `gooey` schemes need the Motion or GSAP engine: they read
 * velocity every frame to stretch, wobble and melt shapes. With the CSS engine
 * they fall back to `expressive`.
 */
import type { Spring } from "@/registry/lib/spring";

export { adapter } from "@/registry/lib/adapters/css";

export type MotionScheme = "standard" | "expressive" | "tactile" | "fluid" | "gooey";
/** Schemes drawn frame by frame from velocity, which only the Motion and GSAP engines report. */
export type SoftScheme = "fluid" | "gooey";
export const isSoftScheme = (scheme: string): scheme is SoftScheme => scheme === "fluid" || scheme === "gooey";
export type SpringType = "spatial" | "effects";
export type SpringSpeed = "fast" | "default" | "slow";

export type SpringTokens = Record<SpringType, Record<SpringSpeed, Spring>>;

/**
 * Material 3 Expressive motion schemes.
 * Spatial springs move things (position, size, shape) and may overshoot;
 * effects springs fade and recolor, and never overshoot.
 */
export const springs: Record<MotionScheme, SpringTokens> = {
  expressive: {
    spatial: {
      fast: { dampingRatio: 0.6, stiffness: 800 },
      default: { dampingRatio: 0.8, stiffness: 380 },
      slow: { dampingRatio: 0.8, stiffness: 200 },
    },
    effects: {
      fast: { dampingRatio: 1, stiffness: 3800 },
      default: { dampingRatio: 1, stiffness: 1600 },
      slow: { dampingRatio: 1, stiffness: 800 },
    },
  },
  /*
   * Tactile: a good mechanical key. Everything arrives almost at once, with a
   * short, sharp recoil on small things and a dead stop on large ones. The
   * character is in the speed: it never overshoots further than `expressive`,
   * because tab indicators and switch handles only have room for that much.
   */
  tactile: {
    spatial: {
      fast: { dampingRatio: 0.6, stiffness: 2200 },
      default: { dampingRatio: 0.8, stiffness: 1300 },
      slow: { dampingRatio: 0.9, stiffness: 800 },
    },
    effects: {
      fast: { dampingRatio: 1, stiffness: 5600 },
      default: { dampingRatio: 1, stiffness: 2600 },
      slow: { dampingRatio: 1, stiffness: 1400 },
    },
  },
  /*
   * Fluid: soft, low-stiffness springs that glide into place with very little
   * overshoot. The liveliness lives in the shape instead (see FluidTokens):
   * it stretches with speed, splats when it stops, and jiggles back.
   */
  fluid: {
    spatial: {
      fast: { dampingRatio: 0.78, stiffness: 420 },
      default: { dampingRatio: 0.82, stiffness: 200 },
      slow: { dampingRatio: 0.86, stiffness: 110 },
    },
    effects: {
      fast: { dampingRatio: 1, stiffness: 1400 },
      default: { dampingRatio: 1, stiffness: 700 },
      slow: { dampingRatio: 1, stiffness: 360 },
    },
  },
  /*
   * Gooey: everything `fluid` does, but sticky. Shapes that part keep hold of
   * each other through a neck until it snaps (see GooeyTokens), so the springs
   * leave quickly, to stretch it, and land soft.
   */
  gooey: {
    spatial: {
      fast: { dampingRatio: 0.72, stiffness: 480 },
      default: { dampingRatio: 0.74, stiffness: 260 },
      slow: { dampingRatio: 0.8, stiffness: 130 },
    },
    effects: {
      fast: { dampingRatio: 1, stiffness: 1600 },
      default: { dampingRatio: 1, stiffness: 800 },
      slow: { dampingRatio: 1, stiffness: 400 },
    },
  },
  standard: {
    spatial: {
      fast: { dampingRatio: 0.9, stiffness: 1400 },
      default: { dampingRatio: 0.9, stiffness: 700 },
      slow: { dampingRatio: 0.9, stiffness: 300 },
    },
    effects: {
      fast: { dampingRatio: 1, stiffness: 3800 },
      default: { dampingRatio: 1, stiffness: 1600 },
      slow: { dampingRatio: 1, stiffness: 800 },
    },
  },
};

/** Duration + easing tokens for transitions that are not spring-based. */
export const durations = {
  short: 100,
  medium: 250,
  long: 450,
  "extra-long": 700,
} as const;

/**
 * Material's emphasized curve is two joined Béziers, which `cubic-bezier()`
 * can't draw: `M 0,0 C 0.05,0 0.133,0.06 0.167,0.4 C 0.208,0.82 0.25,1 1,1`.
 * These points follow it to within 0.5%.
 */
const emphasized =
  "linear(0, 0.008 3.2%, 0.033 6.2%, 0.073 9%, 0.127 11.4%, 0.193 13.3%, 0.271 15%, 0.348 16.1%, 0.478 17.5%, 0.545 18.3%, " +
  "0.607 19.4%, 0.66 20.6%, 0.717 22.4%, 0.765 24.6%, 0.808 27.2%, 0.845 30.4%, 0.883 35%, 0.915 40.6%, 0.963 55%, 0.991 74.4%, 1)";

export const easings = {
  standard: "cubic-bezier(0.2, 0, 0, 1)",
  "standard-decelerate": "cubic-bezier(0, 0, 0, 1)",
  "standard-accelerate": "cubic-bezier(0.3, 0, 1, 1)",
  emphasized,
  "emphasized-decelerate": "cubic-bezier(0.05, 0.7, 0.1, 1)",
  "emphasized-accelerate": "cubic-bezier(0.3, 0, 0.8, 0.15)",
} as const;

/**
 * How fluid motion bends shapes. Speed is measured in element-sizes per
 * second, so small and large elements deform alike.
 */
export interface FluidTokens {
  /** Stretch per (size / second) of speed along the direction of travel. */
  viscosity: number;
  /** Upper bound on stretch; 0.3 = up to 30% longer and ~23% thinner. */
  maxStretch: number;
  /** How far a press squashes an element (0.06 = 6% wider, ~6% shorter). */
  squash: number;
  /** Damping ratio of the shape's jelly wobble: after moving, pressing or popping (lower = wobblier). */
  wobble: number;
}

export const fluid: FluidTokens = { viscosity: 0.05, maxStretch: 0.3, squash: 0.07, wobble: 0.3 };

/** How gooey motion bends shapes, and how they hold on to each other. Distances are in thicknesses of the shape. */
export interface GooeyTokens extends FluidTokens {
  /** Surface tension: how far apart shapes melt together, and how round the join is. */
  stick: number;
  /** How far a neck stretches before it snaps. */
  reach: number;
}

export const gooey: GooeyTokens = { viscosity: 0.06, maxStretch: 0.38, squash: 0.1, wobble: 0.3, stick: 0.42, reach: 2.4 };

export interface MotionTokens {
  /** Scheme used when a component has no `motion` prop. */
  scheme: MotionScheme;
  springs: Record<MotionScheme, SpringTokens>;
  durations: Record<string, number>;
  easings: Record<string, string>;
  fluid: FluidTokens;
  gooey: GooeyTokens;
}

export const defaultMotion: MotionTokens = { scheme: "expressive", springs, durations, easings, fluid, gooey };

/**
 * Resolve a spring token, e.g. `getSpring("expressive", "spatial", "fast")`.
 * Pass the element that moves to get its theme's version: springs changed with
 * `createTheme({ motion: { springs } })` are in its CSS variables.
 */
export function getSpring(scheme: MotionScheme, type: SpringType, speed: SpringSpeed = "default", element?: Element | null): Spring {
  const spring = springs[scheme][type][speed];
  if (!element || typeof getComputedStyle === "undefined") return spring;
  const style = getComputedStyle(element);
  const read = (name: string, fallback: number) =>
    Number.parseFloat(style.getPropertyValue(`--ex-motion-${scheme}-${type}-${speed}-${name}`)) || fallback;
  return { dampingRatio: read("damping", spring.dampingRatio), stiffness: read("stiffness", spring.stiffness) };
}
