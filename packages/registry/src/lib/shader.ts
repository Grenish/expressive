"use client";

import * as React from "react";
import type { ColorRole } from "@/registry/tokens/colors";
import { resolveScheme } from "@/registry/lib/use-fluid";
import type { MotionProp } from "@/registry/lib/use-motion";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";

/*
 * Shared plumbing for the SVG shaders: colors from theme roles, filter ids,
 * seeded randomness and the frame loop. Every shader is plain SVG (filter
 * primitives, gradients and paths), so it renders on the server, scales
 * without blur and themes through the same --ex-color-* variables as every
 * other component.
 */

type Kebab<S extends string> = S extends `${infer Head}${infer Tail}`
  ? `${Head extends Lowercase<Head> ? Head : `-${Lowercase<Head>}`}${Kebab<Tail>}`
  : S;

/** A color role as Tailwind spells it: `primary`, `tertiary-container`, `on-surface-variant`… */
export type ShaderRole = Kebab<ColorRole>;

/** A color role (follows the theme, light and dark) or any CSS color. */
export type ShaderColor = ShaderRole | (string & {});

const ROLE = /^(on-)?(primary|secondary|tertiary|error|background|surface|outline|inverse|shadow|scrim)(-[a-z]+)*$/;

/** `"primary"` → `var(--ex-color-primary)`; anything else passes through as a CSS color. */
export function shaderColor(color: ShaderColor): string {
  return ROLE.test(color) ? `var(--ex-color-${color})` : color;
}

/** A React id that is safe inside `url(#…)` references. */
export function useShaderId(name: string): string {
  return `ex-${name}-${React.useId().replace(/[^\w-]/g, "")}`;
}

/** Deterministic random numbers in [0, 1), so server and client render the same layout. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Rounds a computed number before it goes into markup. `**`, `Math.sin` and the like may
 * end in a different digit on the server than in the browser, and React reports the mismatch.
 */
export function round(value: number, digits = 4): number {
  return Number(value.toFixed(digits));
}

/** An SVG string as a data URI, for `background-image` or `<feImage href>`. */
export function svgDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** `true` when this shader must hold still: reduced motion, `motion="none"`, or a theme whose scheme is `none`. */
export function isStill(element: Element | null, motion: MotionProp | undefined, reducedMotion: boolean): boolean {
  return reducedMotion || resolveScheme(element, motion) === "none";
}

export interface ShaderLoopOptions {
  /** Run continuously (ambient animation). Without it the loop only runs after `wake()` until `tick` returns false. */
  playing?: boolean;
  motion?: MotionProp;
  /** Cap the frame rate, e.g. 12 for film grain. Pass a function to change the cap as it runs. */
  fps?: number | (() => number);
  /** How far off screen it keeps running, for effects that reach out of their box. */
  margin?: string;
}

/**
 * One requestAnimationFrame loop per shader. `tick(time, delta)` gets seconds
 * of playback (paused time doesn't count, so effects resume where they
 * stopped) and returns whether it still has work to do, like a spring that
 * hasn't settled. The loop pauses while the element is off screen or the tab
 * is hidden, and never runs with reduced motion. Call `wake()` from pointer or
 * scroll handlers to start it for interactive effects.
 */
export function useShaderLoop(
  ref: React.RefObject<Element | null>,
  tick: (time: number, delta: number) => boolean,
  { playing = false, motion, fps, margin = "64px" }: ShaderLoopOptions = {},
) {
  const reducedMotion = useReducedMotion();
  const tickRef = React.useRef(tick);
  React.useLayoutEffect(() => {
    tickRef.current = tick;
  });

  const [loop] = React.useState(() => {
    const state = { frame: 0, last: 0, time: 0, visible: true, allowed: false, playing: false, fps: 0 as number | (() => number) };
    const frame = (now: number) => {
      state.frame = 0;
      const delta = state.last ? Math.min((now - state.last) / 1000, 0.1) : 0;
      const fps = typeof state.fps === "function" ? state.fps() : state.fps;
      if (fps && state.last && delta < 1 / fps - 0.002) {
        state.frame = requestAnimationFrame(frame);
        return;
      }
      state.last = now;
      state.time += delta;
      const more = tickRef.current(state.time, delta);
      if (more || state.playing) state.frame = requestAnimationFrame(frame);
    };
    return {
      state,
      start() {
        if (state.frame || !state.allowed || !state.visible || document.hidden) return;
        state.last = 0;
        state.frame = requestAnimationFrame(frame);
      },
      stop() {
        cancelAnimationFrame(state.frame);
        state.frame = 0;
      },
    };
  });

  // Off screen or in a background tab: stop drawing.
  React.useEffect(() => {
    const element = ref.current;
    const update = () => (loop.state.visible && !document.hidden ? loop.start() : loop.stop());
    const observer =
      element && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              loop.state.visible = Boolean(entry?.isIntersecting);
              update();
            },
            { rootMargin: margin },
          )
        : undefined;
    if (element) observer?.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", update);
      loop.stop();
    };
  }, [ref, loop, margin]);

  React.useEffect(() => {
    loop.state.allowed = !isStill(ref.current, motion, reducedMotion);
    loop.state.playing = playing;
    loop.state.fps = fps ?? 0;
    if (!loop.state.allowed) loop.stop();
    else if (playing) loop.start();
  }, [ref, loop, motion, reducedMotion, playing, fps]);

  const wake = React.useCallback(() => loop.start(), [loop]);
  return { wake, reducedMotion: reducedMotion || motion === "none" };
}

/** Width and height of an element in CSS pixels, kept current with a ResizeObserver. */
export function useElementSize(ref: React.RefObject<Element | null>, onResize?: (width: number, height: number) => void) {
  const [size, setSize] = React.useState<{ width: number; height: number } | null>(null);
  const callback = React.useRef(onResize);
  React.useLayoutEffect(() => {
    callback.current = onResize;
  });
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      if (!width || !height) return;
      setSize((current) => (current && current.width === width && current.height === height ? current : { width, height }));
      callback.current?.(width, height);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
