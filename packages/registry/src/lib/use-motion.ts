"use client";

import * as React from "react";
import { type MotionScheme, type SpringSpeed, type SpringType, adapter, defaultMotion, getSpring, isSoftScheme } from "@/registry/tokens/motion";
import { cssName, keepStyles } from "@/registry/lib/adapters/inline-styles";
import type { Keyframes, MotionAdapter, MotionControls } from "@/registry/lib/adapters/types";
import { useReducedMotion } from "@/registry/lib/use-reduced-motion";

export type MotionProp = MotionScheme | "none";

export interface MotionAnimateOptions {
  type?: SpringType;
  speed?: SpringSpeed;
  delay?: number;
}

/**
 * Override the engine from `tokens/motion.ts` for part of the tree,
 * e.g. `<MotionAdapterContext value={gsapAdapter}>` in tests or demos.
 */
export const MotionAdapterContext = React.createContext<MotionAdapter>(adapter);

const noop: MotionControls = { finished: Promise.resolve(), cancel() {} };

/** The motion scheme that applies to `element`: the prop, else `--ex-motion-scheme` from the theme. */
export function resolveScheme(element: Element | null, motion?: MotionProp): MotionScheme | "none" {
  if (motion) return motion;
  if (!element || typeof getComputedStyle === "undefined") return defaultMotion.scheme;
  const value = getComputedStyle(element).getPropertyValue("--ex-motion-scheme").trim();
  return (value as MotionScheme | "none") || defaultMotion.scheme;
}

/**
 * Imperative animations through the active motion adapter (CSS, Motion, GSAP
 * or your own). Without a `motion` argument the element's own scheme applies.
 * Respects `prefers-reduced-motion` and `motion="none"` by jumping straight to
 * the final keyframe. `fluid` and `gooey` fall back to `expressive` on engines
 * without a fluid driver.
 */
export function useMotion(motion?: MotionProp) {
  const engine = React.useContext(MotionAdapterContext);
  const reducedMotion = useReducedMotion();

  const animate = React.useCallback(
    (element: Element | null, keyframes: Keyframes, { type = "spatial", speed = "default", delay }: MotionAnimateOptions = {}) => {
      if (!element) return noop;
      let scheme = resolveScheme(element, motion);
      if (reducedMotion || scheme === "none") {
        const cancel = keepStyles(element, Object.keys(keyframes));
        for (const [property, values] of Object.entries(keyframes)) {
          (element as HTMLElement).style.setProperty(cssName(property), String(values[values.length - 1]));
        }
        return { finished: Promise.resolve(), cancel };
      }
      if (isSoftScheme(scheme) && !engine.fluid) scheme = "expressive";
      return engine.animate(element, keyframes, { spring: getSpring(scheme, type, speed, element), delay });
    },
    [reducedMotion, engine, motion],
  );

  /** Whether `element` currently animates with a soft scheme: fluid or gooey. */
  const isFluid = React.useCallback(
    (element: Element | null) => Boolean(element && engine.fluid && !reducedMotion && isSoftScheme(resolveScheme(element, motion))),
    [engine, reducedMotion, motion],
  );

  return { animate, isFluid, reducedMotion: reducedMotion || motion === "none", engine: engine.name };
}
