"use client";

import * as React from "react";
import { Grain } from "@/registry/components/shaders/grain";
import { seededRandom, useElementSize, useShaderId, useShaderLoop } from "@/registry/lib/shader";
import type { MotionProp } from "@/registry/lib/use-motion";
import { cn } from "@/registry/lib/utils";

export interface SceneryProps extends React.ComponentProps<"div"> {
  seed?: number;
  speed?: number;
  playing?: boolean;
  interactive?: boolean;
  motion?: MotionProp;
}

interface Frame {
  time: number;
  /** Pointer coordinates in the scene, with weight easing from 0 to 1 on entry. */
  x: number;
  y: number;
  weight: number;
  /** Seconds since the last frame, whatever the speed. */
  delta: number;
  /** A pointer is over the scene right now, and held down on it. */
  pointing: boolean;
  pressing: boolean;
}

/**
 * Keep a fixed horizon and square pixels in portrait and landscape. Only the frame callback runs per tick.
 * Return true from it to keep the frames coming while something is still settling.
 */
export function useScenery(
  name: string, props: SceneryProps, draw: (frame: Frame) => boolean | void,
  fps: number | ((pixels: number) => number) = 30,
  /** Frames per second while a pointer is over it, when that takes more. A function decides for every frame. */
  followed?: number | ((pointing: boolean) => number),
) {
  const { speed = 1, playing = true, motion, interactive, seed = 1, onPointerMove, onPointerDown, onPointerUp, onPointerLeave, onPointerCancel, ...rest } = props;
  const id = useShaderId(name);
  const ref = React.useRef<HTMLDivElement>(null);
  const size = useElementSize(ref);
  const width = size ? Math.max(1, Math.round((size.width / size.height) * 600)) : 1000;
  const frameRate = typeof fps === "number" ? fps : fps(size ? size.width * size.height * (window.devicePixelRatio || 1) ** 2 : 0);
  const frame = React.useRef<Frame>({ time: 0, x: 0, y: 0, weight: 0, delta: 0, pointing: false, pressing: false });
  const target = React.useRef<{ x: number; y: number } | null>(null);
  const release = React.useRef(0);
  const pressed = React.useRef(false);
  const pace = React.useCallback(() => (typeof followed === "function" ? followed(frame.current.pointing) : followed && frame.current.pointing ? followed : frameRate), [followed, frameRate]);
  const { wake, reducedMotion } = useShaderLoop(ref, (_, dt) => {
    if (!playing) return false;
    const f = frame.current;
    f.time += dt * speed;
    if (release.current > 0) {
      release.current = Math.max(0, release.current - dt);
      if (!release.current) target.current = null;
    }
    const point = interactive && target.current;
    const ease = 1 - Math.exp(-dt * 7);
    if (point) {
      f.x += (point.x - f.x) * (f.weight ? ease : 1);
      f.y += (point.y - f.y) * (f.weight ? ease : 1);
    }
    f.weight += ((point ? 1 : 0) - f.weight) * ease;
    if (f.weight < 0.001) f.weight = 0;
    f.delta = dt;
    f.pointing = Boolean(point);
    f.pressing = f.pointing && pressed.current;
    if (draw(f)) return true;
    return point ? release.current > 0 || f.weight < 0.999 || Math.abs(f.x - point.x) + Math.abs(f.y - point.y) > 0.1 : f.weight > 0;
  }, { playing: playing && speed > 0, motion, fps: pace });

  function track(event: React.PointerEvent<HTMLDivElement>) {
    if (!interactive || !playing) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    release.current = 0;
    target.current = { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * 600 };
    wake();
  }

  function leave(tap = false) {
    pressed.current = false;
    // A touch can end before the first animation frame. Hold its position briefly.
    if (tap && playing && interactive && target.current) release.current = 0.36;
    else target.current = null;
    if (interactive && playing) wake();
  }

  return {
    width, id, seed, reducedMotion,
    root: {
      ...rest, ref, "data-slot": name,
      className: cn("relative isolate overflow-hidden", rest.className),
      onPointerDown(event: React.PointerEvent<HTMLDivElement>) { onPointerDown?.(event); pressed.current = true; track(event); },
      onPointerUp(event: React.PointerEvent<HTMLDivElement>) { onPointerUp?.(event); pressed.current = false; },
      onPointerMove(event: React.PointerEvent<HTMLDivElement>) { onPointerMove?.(event); track(event); },
      onPointerLeave(event: React.PointerEvent<HTMLDivElement>) { onPointerLeave?.(event); leave(event.pointerType === "touch"); },
      onPointerCancel(event: React.PointerEvent<HTMLDivElement>) { onPointerCancel?.(event); leave(); },
    },
  };
}

export function Landscape({ width, children }: { width: number; children: React.ReactNode }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <svg aria-hidden viewBox={`0 0 ${width} 600`} preserveAspectRatio="none" className="size-full">
        {children}
      </svg>
      <Grain opacity={0.15} />
    </div>
  );
}

/** Midpoint displacement adds smaller crags between the art-directed peaks. */
export function ridge(width: number, heights: number[], seed: number, roughness: number) {
  const random = seededRandom(seed);
  let line = heights;
  for (let amplitude = roughness; amplitude > 0.6; amplitude *= 0.58) {
    const next = [line[0]!];
    for (let i = 1; i < line.length; i++) {
      next.push((line[i - 1]! + line[i]!) / 2 + (random() - 0.5) * amplitude, line[i]!);
    }
    line = next;
  }
  return "M" + line.map((y, i) => `${((i / (line.length - 1)) * width).toFixed(1)} ${y.toFixed(1)}`).join("L") + `V600H0Z`;
}
